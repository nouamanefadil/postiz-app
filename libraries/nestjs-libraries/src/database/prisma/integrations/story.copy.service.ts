import { Injectable } from '@nestjs/common';
import { Integration } from '@prisma/client';
import { execFile } from 'child_process';
import { createReadStream, createWriteStream } from 'fs';
import { mkdtemp, rm } from 'fs/promises';
import { escape } from 'lodash';
import { tmpdir } from 'os';
import { join } from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { promisify } from 'util';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { RefreshIntegrationService } from '@gitroom/nestjs-libraries/integrations/refresh.integration.service';
import { MediaService } from '@gitroom/nestjs-libraries/database/prisma/media/media.service';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { NotificationService } from '@gitroom/nestjs-libraries/database/prisma/notifications/notification.service';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { UploadFactory } from '@gitroom/nestjs-libraries/upload/upload.factory';
import {
  getMaxSize,
  maxSizeStream,
  uploadStreamToStorage,
} from '@gitroom/nestjs-libraries/upload/custom.upload.validation';
import { SaveMediaInformationDto } from '@gitroom/nestjs-libraries/dtos/media/save.media.information.dto';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';

// Run in the temporary folder of a story, on fixed file names; ffmpeg comes with
// the image (Dockerfile.dev). The input format is always given (-f), it must not
// be guessed: a playlist posing as a video could make ffmpeg open other files.
const READ_RATE =
  'ffprobe -v error -f mov -select_streams v:0 -show_entries stream=avg_frame_rate -of default=nw=1:nk=1 story.mp4';
// 5 seconds with a silent track, in an even size (H.264 needs it) and with the
// colours of a video: those of a JPEG are coded differently
const FROM_PHOTO =
  'ffmpeg -nostdin -v error -f image2 -loop 1 -framerate 30 -t 5 -i story.jpg -f lavfi -t 5 -i anullsrc -c:a aac -vf scale=trunc(iw/2)*2:trunc(ih/2)*2:out_range=tv:out_color_matrix=bt709,setparams=colorspace=bt709';
const FROM_VIDEO = 'ffmpeg -nostdin -v error -f mov -i story.mp4 -c:a copy';
// 2 threads: other apps run on the same server
const TO_VIDEO =
  '-r 30 -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -threads 2 -movflags +faststart video.mp4';

// The first image of the video, for the calendar: showing the video itself
// there would download up to 1 MB of it
const picture = (video: string) =>
  `ffmpeg -nostdin -v error -f mov -i ${video} -frames:v 1 -vf scale=720:-2 -q:v 8 picture.jpg`;

const run = (command: string, cwd: string) => {
  const [program, ...args] = command.split(' ');
  return promisify(execFile)(program, args, { cwd, timeout: 5 * 60 * 1000 });
};

// Tayra Social: prepares the live stories of the channels that turned on
// COPY_STORIES_SETTING as drafts for the channels that take them
// (storyDraftSettings). Nothing is published or sent to a platform: the user
// opens the draft and posts it, TikTok asks for consent before every upload.
@Injectable()
export class StoryCopyService {
  private storage = UploadFactory.createStorage();
  constructor(
    private _integrationService: IntegrationService,
    private _integrationManager: IntegrationManager,
    private _refreshIntegrationService: RefreshIntegrationService,
    private _mediaService: MediaService,
    private _postsService: PostsService,
    private _notificationService: NotificationService
  ) {}

  async copyStories() {
    for (const channel of await this._integrationService.getStoryChannels()) {
      try {
        await this.copyChannel(channel);
      } catch (err) {
        console.error(
          `Copy stories: channel ${channel.id}: ${(err as Error)?.message}`
        );
        if (err instanceof RefreshToken) {
          // flags the channel and tells the user, it is skipped until reconnected
          await this._refreshIntegrationService
            .refresh(channel, err.message)
            .catch(() => {});
        }
      }
    }
  }

  private async copyChannel(channel: Integration) {
    const { organizationId } = channel;
    const targets = (
      await this._integrationService.getIntegrationsList(organizationId)
    ).filter(
      (p) =>
        !p.disabled &&
        !p.refreshNeeded &&
        !p.inBetweenSteps &&
        this._integrationManager.getSocialIntegration(p.providerIdentifier)
          ?.storyDraftSettings
    );
    if (!targets.length) {
      return;
    }

    const stories =
      (await this._integrationManager
        .getSocialIntegration(channel.providerIdentifier)
        ?.stories?.(channel.internalId, channel.token)) || [];
    const newIds = await this._integrationService.loadExisingData(
      'copyStories',
      channel.id,
      stories.map((p) => p.id)
    );

    let drafts = 0;
    for (const story of stories.filter((p) => newIds.includes(p.id))) {
      try {
        const media = await this.saveVideo(
          organizationId,
          story.url,
          story.photo
        );
        // before the draft: a crash in between skips a story, never doubles it
        await this._integrationService.saveExisingData(
          'copyStories',
          channel.id,
          [story.id]
        );
        await this._postsService.createPost(
          organizationId,
          {
            date: new Date().toISOString(),
            order: makeId(10),
            shortLink: false,
            type: 'draft',
            tags: [],
            posts: targets.map((p) => ({
              settings: {
                __type: p.providerIdentifier as any,
                ...this._integrationManager.getSocialIntegration(
                  p.providerIdentifier
                ).storyDraftSettings,
              } as any,
              group: makeId(10),
              integration: { id: p.id },
              value: [
                {
                  id: makeId(10),
                  delay: 0,
                  content: story.caption
                    ? `<p>${escape(story.caption)}</p>`
                    : '',
                  image: [media],
                },
              ],
            })),
          },
          'AUTOPOST'
        );
        drafts++;
      } catch (err) {
        console.error(
          `Copy stories: story ${story.id}: ${(err as Error)?.message}`
        );
      }
    }

    if (drafts) {
      await this._notificationService.inAppNotification(
        organizationId,
        'Stories ready to post',
        `${drafts} new ${drafts === 1 ? 'story' : 'stories'} from ${
          channel.name
        } ready as ${
          drafts === 1 ? 'a draft' : 'drafts'
        } in your calendar. Open a draft and press "Post now" to send it.`
      );
    }
  }

  // Saves a story in the media library as a video the platforms take: 23 to 60
  // images per second. Instagram has a photo as a picture, and a photo with
  // sound as a video of 1 image per second: both become a video of 30.
  private async saveVideo(organizationId: string, url: string, photo: boolean) {
    const dir = await mkdtemp(join(tmpdir(), 'story-'));
    try {
      let file = photo ? 'story.jpg' : 'story.mp4';
      const response = await fetch(url, {
        // @ts-ignore — undici option, not in lib.dom fetch types
        dispatcher: getSsrfSafeDispatcher(),
      });
      if (!response.ok || !response.body) {
        throw new Error('Failed to fetch the file');
      }
      await pipeline(
        Readable.fromWeb(response.body as any),
        maxSizeStream(getMaxSize(photo ? 'image/jpeg' : 'video/mp4')),
        createWriteStream(join(dir, file))
      );

      if (photo || !(await this.hasUsualRate(dir))) {
        await run(`${photo ? FROM_PHOTO : FROM_VIDEO} ${TO_VIDEO}`, dir);
        file = 'video.mp4';
      }

      // a story whose picture can't be made is still a draft
      const thumbnail = await run(picture(file), dir)
        .then(() => this.upload(dir, 'picture.jpg'))
        .then(({ path }) => path)
        .catch((): string | null => null);
      const { originalname, path } = await this.upload(dir, file);
      const media = await this._mediaService.saveFile(
        organizationId,
        originalname,
        path
      );
      if (thumbnail) {
        await this._mediaService.saveMediaInformation(organizationId, {
          id: media.id,
          thumbnail,
        } as SaveMediaInformationDto);
      }
      return { id: media.id, path, ...(thumbnail ? { thumbnail } : {}) };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  private upload(dir: string, file: string) {
    return uploadStreamToStorage(
      this.storage,
      Readable.toWeb(createReadStream(join(dir, file))) as any
    );
  }

  private async hasUsualRate(dir: string) {
    // "30/1", "0/0" when unknown
    const [images, seconds] = (await run(READ_RATE, dir)).stdout
      .split('/')
      .map(Number);
    return images / seconds >= 23 && images / seconds <= 60;
  }
}
