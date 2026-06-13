/**
 * Created by beiwan on 2017/12/29.
 */
const util = require('util')
const fs = require('fs');
const path = require('path');
const exec = util.promisify(require('child_process').exec)

const ADB_PATH = 'adb'
const SCREENCAP_REMOTE_PATH = '/sdcard/screencap.png'
const SCREENCAP_PATH = path.resolve('.', 'public/images/jump_screencap')
const CONFIG_PATH = path.resolve('.', 'config.json')

const DEFAULT_BOOM = 4.88

// Load BOOM from config file or use default
let BOOM = DEFAULT_BOOM
try {
    if (fs.existsSync(CONFIG_PATH)) {
        const configData = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))
        if (configData.boom && typeof configData.boom === 'number') {
            BOOM = configData.boom
        }
    }
} catch (e) {
    console.log('Failed to load config, using default BOOM:', DEFAULT_BOOM)
}

getConfig = () => {
    return { boom: BOOM, defaultBoom: DEFAULT_BOOM }
}

setConfig = (newBoom) => {
    if (typeof newBoom !== 'number' || newBoom <= 0) {
        throw new Error('Invalid BOOM value')
    }
    BOOM = newBoom
    fs.writeFileSync(CONFIG_PATH, JSON.stringify({ boom: BOOM }, null, 2))
    return { boom: BOOM }
}

jumpGo = async (timeout) => {
    const r = Math.random() * 20
    const {stdout} = await exec(`${ADB_PATH} shell input touchscreen swipe ${150+r} ${200+r} ${140+r} ${100+r} ${timeout}`)
    console.log(stdout)
    return { timeout, randomOffset: r }
}

fetchScreenCap = async () => {
    const {stdout, stderr} = await exec(`${ADB_PATH} shell screencap -p ${SCREENCAP_REMOTE_PATH}`)
    console.log('fetch...')
}

pullScreenCap = async () => {
    const {stdout, stderr} = await exec(`${ADB_PATH} pull ${SCREENCAP_REMOTE_PATH} ${SCREENCAP_PATH}/screencap.png`, [])
    console.log('pull...')
}

distance = (start, end) => {
    return Math.sqrt(Math.pow((start.x - end.x), 2) + Math.pow((start.y - end.y), 2));
}

iJump = async (dist, customBoom) => {
    const boomToUse = customBoom || BOOM
    const pressDuration = parseInt(dist * boomToUse)

    try {
        const jumpResult = await jumpGo(pressDuration)

        await setTimeout(async() => {
            await fetchScreenCap()
            await pullScreenCap()
        }, 2000)

        return {
            success: true,
            distance: dist,
            boom: boomToUse,
            pressDuration: pressDuration,
            timestamp: new Date().toISOString(),
            jumpDetails: jumpResult
        }
    } catch (error) {
        return {
            success: false,
            distance: dist,
            boom: boomToUse,
            pressDuration: pressDuration,
            timestamp: new Date().toISOString(),
            error: error.message
        }
    }
}

refreshScreencap = async() => {
    await fetchScreenCap()
    await pullScreenCap()
}

module.exports = {
    iJump,
    refreshScreencap,
    getConfig,
    setConfig,
    DEFAULT_BOOM
}
