import {Config} from '@remotion/cli/config';

// 24 fps on ones (Line-Art Cutaway, STYLE.md §5). WebGL through ANGLE/Metal on Apple silicon.
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setChromiumOpenGlRenderer('angle');
Config.setConcurrency(4);
Config.setOverwriteOutput(true);
