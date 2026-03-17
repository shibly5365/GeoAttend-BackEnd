import fs from 'fs/promises';

export const deleteFileIfExists = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.unlink(filePath);
  } catch (_err) {
    // ignore
  }
};
