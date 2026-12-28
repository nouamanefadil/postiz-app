import { Injectable } from '@nestjs/common';
import { Integration } from '@prisma/client';
import { escape } from 'lodash';
import { IntegrationService } from '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service';
import { IntegrationManager } from '@gitroom/nestjs-libraries/integrations/integration.manager';
import { RefreshIntegrationService } from '@gitroom/nestjs-libraries/integrations/refresh.integration.service';
import { MediaService } from '@gitroom/nestjs-libraries/database/prisma/media/media.service';
import { PostsService } from '@gitroom/nestjs-libraries/database/prisma/posts/posts.service';
import { NotificationService } from '@gitroom/nestjs-libraries/database/prisma/notifications/notification.service';
import { RefreshToken } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { makeId } from '@gitroom/nestjs-libraries/services/make.is';

// Tayra Social: prepares the live stories of the channels that turned on
// COPY_STORIES_SETTING as drafts for the channels that take them
// (storyDraftSettings). Nothing is published or sent to a platform: the user
// opens the draft and posts it, TikTok asks for consent before every upload.
@Injectable()
export class StoryCopyService {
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
        const media = await this._mediaService.uploadFromUrl(
          organizationId,
          story.url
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
                  image: [{ id: media.id, path: media.path }],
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
}
