import { continueAsNew, proxyActivities, sleep } from '@temporalio/workflow';
import { StoryCopyActivity } from '@gitroom/orchestrator/activities/story.copy.activity';

const { copyStories } = proxyActivities<StoryCopyActivity>({
  startToCloseTimeout: '30 minute',
  taskQueue: 'main',
  // the next round is the retry
  retry: { maximumAttempts: 1 },
});

// Started with RUN_CRON (infinite.workflow.register.ts). The platforms send no
// webhook for a new story, so they are read every 5 minutes (StoryCopyService).
export async function storyCopyWorkflow() {
  for (let round = 0; round < 200; round++) {
    try {
      await copyStories();
    } catch (err) {}
    await sleep('5 minutes');
  }
  // keeps the history small
  return await continueAsNew<typeof storyCopyWorkflow>();
}
