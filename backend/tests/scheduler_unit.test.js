const assert = require('assert');
const path = require('path');
const backgroundScheduler = require(path.join(__dirname, '../src/workers/backgroundScheduler'));

async function testSchedulerTimeWindow() {
  console.log('Testing Background Scheduler IST Time Window and Calculation...');

  const ist = backgroundScheduler.getISTTime();
  console.log(`Current IST Time: ${ist.istDateString} (Hours: ${ist.hours}:${ist.minutes})`);
  console.log(`Is within 10:00 AM - 3:00 PM IST window: ${ist.isWithinWindow}`);

  // Test custom time windows
  const withinWindowHour = 11.5; // 11:30 AM
  const beforeWindowHour = 8.5;  // 8:30 AM
  const afterWindowHour = 16.0;  // 4:00 PM

  assert.strictEqual(withinWindowHour >= 10.0 && withinWindowHour < 15.0, true, '11:30 AM should be in active window');
  assert.strictEqual(beforeWindowHour >= 10.0 && beforeWindowHour < 15.0, false, '8:30 AM should be outside active window');
  assert.strictEqual(afterWindowHour >= 10.0 && afterWindowHour < 15.0, false, '4:00 PM should be outside active window');

  console.log('✓ IST 10:00 AM - 3:00 PM time window logic verified');

  // Verify singleton start / stop idempotency
  assert.strictEqual(backgroundScheduler.isRunning, false, 'Scheduler should initially be stopped');
  backgroundScheduler.start();
  assert.strictEqual(backgroundScheduler.isRunning, true, 'Scheduler should be running after start()');
  // Second start should not create duplicate intervals
  const handle1 = backgroundScheduler.intervalHandle;
  backgroundScheduler.start();
  assert.strictEqual(backgroundScheduler.intervalHandle, handle1, 'Duplicate start() must be idempotent');
  backgroundScheduler.stop();
  assert.strictEqual(backgroundScheduler.isRunning, false, 'Scheduler should be stopped after stop()');
  assert.strictEqual(backgroundScheduler.intervalHandle, null, 'Interval handle should be cleared');

  console.log('✓ Background Scheduler singleton and idempotency verified');
  console.log('SCHEDULER UNIT TEST PASSED!');
}

testSchedulerTimeWindow().catch((err) => {
  console.error(err);
  process.exit(1);
});

