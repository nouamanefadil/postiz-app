import { Injectable } from '@nestjs/common';
import { Activity, ActivityMethod } from 'nestjs-temporal-core';
import { StoryCopyService } from '@gitroom/nestjs-libraries/database/prisma/integrations/story.copy.service';

@Injectable()
@Activity()
export class StoryCopyActivity {
  constructor(private _storyCopyService: StoryCopyService) {}

  @ActivityMethod()
  async copyStories() {
    return this._storyCopyService.copyStories();
  }
}
