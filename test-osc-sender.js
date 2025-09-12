#!/usr/bin/env node

const osc = require('osc');

const CONFIG = {
  targetHost: 'localhost',
  targetPort: 7001,
  sendInterval: 2000
};

console.log('OSC Test Sender');
console.log(`Target: ${CONFIG.targetHost}:${CONFIG.targetPort}`);

const oscPort = new osc.UDPPort({
  localAddress: 'localhost',
  localPort: 0,
  remoteAddress: CONFIG.targetHost,
  remotePort: CONFIG.targetPort
});

const TEST_BUTTONS = [
  { address: '/eclipse', name: 'Eclipse (W key)' },
  { address: '/sun', name: 'Sun (D key)' },
  { address: '/moon', name: 'Moon (A key)' },
  { address: '/orbit', name: 'Orbit (S key)' },
  { address: '/next', name: 'Next (Right arrow)' },
  { address: '/previous', name: 'Previous (Left arrow)' }
];

let currentTestIndex = 0;

function sendOSCMessage(address, value) {
  const message = {
    address: address,
    args: [value]
  };
  
  console.log(`Sending OSC: ${address} = ${value}`);
  
  try {
    oscPort.send(message);
  } catch (error) {
    console.error('Error sending OSC message:', error.message);
  }
}

async function simulateButtonPress(buttonInfo) {
  console.log(`\nTesting ${buttonInfo.name}:`);
  
  sendOSCMessage(buttonInfo.address, 0);
  await sleep(100);
  
  sendOSCMessage(buttonInfo.address, 1);
  await sleep(500);
  
  sendOSCMessage(buttonInfo.address, 0);
  await sleep(100);
}

async function runTestSequence() {
  console.log(`\nStarting test sequence ${currentTestIndex + 1}...\n`);
  
  for (const button of TEST_BUTTONS) {
    await simulateButtonPress(button);
    await sleep(300);
  }
  
  currentTestIndex++;
  console.log(`\nTest sequence ${currentTestIndex} completed`);
  console.log(`Next sequence in ${CONFIG.sendInterval/1000} seconds...`);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

oscPort.on('ready', function() {
  console.log('OSC sender ready');
  console.log('Starting test sequences...');
  console.log('Press Ctrl+C to stop');
  
  runTestSequence();
  
  setInterval(runTestSequence, CONFIG.sendInterval);
});

oscPort.on('error', function(error) {
  console.error('OSC port error:', error.message);
});

oscPort.open();

process.on('SIGINT', function() {
  console.log('\n\nStopping OSC test sender...');
  oscPort.close();
  console.log('OSC port closed');
  process.exit(0);
});

console.log('Manual testing functions available:');
console.log('- Use Ctrl+C to stop automatic testing');
console.log('- Each test simulates: press(0) -> hold(1) -> release(0)'); 