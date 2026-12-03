/**
 * Remotion settings for the phifa video. Compositions are laid out at 1920×1080 CSS pixels and
 * rendered at scale 2 (3840×2160), so text and vector figures are drawn natively at 4K.
 * The browser is the pre-installed headless shell when present (set REMOTION_BROWSER to override).
 */
import { Config } from '@remotion/cli/config';
import { existsSync } from 'node:fs';

const shell = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = process.env.REMOTION_BROWSER ?? (existsSync(shell) ? shell : null);
if (browser) Config.setBrowserExecutable(browser);

Config.setVideoImageFormat('png');
Config.setCodec('h264');
Config.setPixelFormat('yuv420p');
Config.setCrf(14);
Config.setX264Preset('slow');
Config.setAudioCodec('aac');
Config.setAudioBitrate('320k');
Config.setConcurrency(3);
Config.setChromiumOpenGlRenderer('swangle');
