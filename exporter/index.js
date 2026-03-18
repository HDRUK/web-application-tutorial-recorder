const ffmpeg = require('fluent-ffmpeg');

// In a packaged Electron app the binary lives in app.asar.unpacked — the OS
// can't execute files inside the asar archive directly.
const ffmpegPath = require('ffmpeg-static').replace('app.asar', 'app.asar.unpacked');
ffmpeg.setFfmpegPath(ffmpegPath);

class Exporter {
  /**
   * Convert a Playwright-recorded .webm to an .mp4.
   * @param {string} inputPath  - path to the .webm file
   * @param {string} outputPath - desired .mp4 output path
   * @returns {Promise<string>} resolves with outputPath on success
   */
  toMp4(inputPath, outputPath) {
    return new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .output(outputPath)
        .videoCodec('libx264')
        .outputOptions([
          '-preset fast',
          '-crf 22',
          '-movflags +faststart',
          '-pix_fmt yuv420p',
        ])
        .on('end', () => resolve(outputPath))
        .on('error', (err) => reject(err))
        .run();
    });
  }
}

module.exports = Exporter;
