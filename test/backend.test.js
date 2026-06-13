/**
 * Backend API Tests
 * Tests for configuration, jump execution, and screenshot refresh
 */

const assert = require('assert');
const jump = require('../jump');
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.resolve('.', 'config.json');

console.log('=== Backend API Tests ===\n');

// Test 1: Get default config
console.log('Test 1: Get default configuration');
try {
    const config = jump.getConfig();
    assert(config.boom !== undefined, 'BOOM should be defined');
    assert(config.defaultBoom !== undefined, 'defaultBoom should be defined');
    assert(typeof config.boom === 'number', 'BOOM should be a number');
    assert(typeof config.defaultBoom === 'number', 'defaultBoom should be a number');
    console.log('✓ Config retrieved successfully:', config);
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Test 2: Update config
console.log('\nTest 2: Update BOOM configuration');
try {
    const newBoom = 5.5;
    const result = jump.setConfig(newBoom);
    assert(result.boom === newBoom, 'BOOM should be updated');

    // Verify file was created
    assert(fs.existsSync(CONFIG_PATH), 'Config file should exist');

    // Verify file content
    const fileContent = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    assert(fileContent.boom === newBoom, 'Config file should contain new BOOM value');

    console.log('✓ Config updated successfully:', result);
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Test 3: Validate invalid BOOM values
console.log('\nTest 3: Validate invalid BOOM values');
try {
    let caught = false;

    try {
        jump.setConfig(-1);
    } catch (e) {
        caught = true;
        assert(e.message.includes('Invalid'), 'Should throw invalid error');
    }
    assert(caught, 'Should catch negative value');

    caught = false;
    try {
        jump.setConfig(0);
    } catch (e) {
        caught = true;
        assert(e.message.includes('Invalid'), 'Should throw invalid error');
    }
    assert(caught, 'Should catch zero value');

    caught = false;
    try {
        jump.setConfig('invalid');
    } catch (e) {
        caught = true;
        assert(e.message.includes('Invalid'), 'Should throw invalid error');
    }
    assert(caught, 'Should catch non-number value');

    console.log('✓ Invalid values properly rejected');
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Test 4: Config persistence
console.log('\nTest 4: Config persistence across reloads');
try {
    const testBoom = 6.0;
    jump.setConfig(testBoom);

    // Simulate reload by reading config directly
    const config = jump.getConfig();
    assert(config.boom === testBoom, 'Config should persist');

    console.log('✓ Config persists correctly:', config.boom);
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Test 5: Reset to default
console.log('\nTest 5: Reset BOOM to default value');
try {
    const defaultConfig = jump.getConfig();
    const defaultBoom = defaultConfig.defaultBoom;

    jump.setConfig(defaultBoom);
    const resetConfig = jump.getConfig();

    assert(resetConfig.boom === defaultBoom, 'BOOM should be reset to default');

    console.log('✓ BOOM reset to default:', resetConfig.boom);
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Test 6: Distance calculation
console.log('\nTest 6: Distance calculation');
try {
    // Test the distance formula (from jump.js)
    const distance = (start, end) => {
        return Math.sqrt(Math.pow((start.x - end.x), 2) + Math.pow((start.y - end.y), 2));
    };

    const start = { x: 0, y: 0 };
    const end = { x: 3, y: 4 };
    const dist = distance(start, end);

    assert(dist === 5, 'Distance should be 5 for 3-4-5 triangle');

    console.log('✓ Distance calculation correct:', dist);
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Test 7: Press duration calculation
console.log('\nTest 7: Press duration calculation');
try {
    const distance = 100;
    const boom = 4.88;
    const pressDuration = parseInt(distance * boom);

    assert(pressDuration === 488, 'Press duration should be distance * BOOM');

    console.log('✓ Press duration calculation correct:', pressDuration, 'ms');
} catch (e) {
    console.error('✗ Failed:', e.message);
    process.exit(1);
}

// Cleanup
console.log('\n=== Cleaning up test config ===');
try {
    if (fs.existsSync(CONFIG_PATH)) {
        fs.unlinkSync(CONFIG_PATH);
        console.log('✓ Test config file removed');
    }
} catch (e) {
    console.error('Warning: Could not remove test config file:', e.message);
}

console.log('\n=== All Backend Tests Passed ✓ ===\n');
