import logger from './logger.js';

const TICK_MS = 15 * 60 * 1000;

const RUN_HOUR = Number.isFinite(Number(process.env.ROUTESTAR_CUSTOMER_DAILY_HOUR))
  ? Math.min(23, Math.max(0, Number(process.env.ROUTESTAR_CUSTOMER_DAILY_HOUR)))
  : 1;

let timer = null;
let runningTick = false;
let lastRunDateKey = null;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

async function tick() {
  if (runningTick) return;
  runningTick = true;
  try {
    if (new Date().getHours() !== RUN_HOUR) return;
    const key = todayKey();
    if (lastRunDateKey === key) return;

    const { launchCustomerSync } = await import(
      '../controllers/customer/routestarCustomersController.js'
    );
    const result = await launchCustomerSync({ startedBy: 'scheduler:daily-customers' });

    if (result.ok) {
      lastRunDateKey = key;
      logger.info('[RouteStar Customer Scheduler] Daily customer sync started');
    } else if (result.code === 'already_running') {
      logger.debug('[RouteStar Customer Scheduler] Skipped - a sync is already running');
    } else {
      logger.warn(`[RouteStar Customer Scheduler] Daily sync not started: ${result.error}`);
    }
  } catch (err) {
    logger.error('[RouteStar Customer Scheduler] Daily sync failed:', err);
  } finally {
    runningTick = false;
  }
}

export function startDailyCustomerSyncScheduler() {
  if (timer) return;
  if (process.env.ROUTESTAR_CUSTOMER_DAILY_SYNC === 'false') {
    logger.info('[RouteStar Customer Scheduler] Daily sync disabled via ROUTESTAR_CUSTOMER_DAILY_SYNC=false');
    return;
  }
  timer = setInterval(() => {
    tick().catch(err =>
      logger.error('[RouteStar Customer Scheduler] Unexpected tick error:', err)
    );
  }, TICK_MS);
  timer.unref?.();
  logger.info(`[RouteStar Customer Scheduler] Daily customer sync armed for ~${RUN_HOUR}:00 local`);
}

export function stopDailyCustomerSyncScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export default startDailyCustomerSyncScheduler;
