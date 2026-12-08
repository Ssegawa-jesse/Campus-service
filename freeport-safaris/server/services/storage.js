'use strict';
// Image storage: Supabase Storage when configured, otherwise public/uploads on local disk.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' };
const VIDEO_EXT = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const localDir = path.join(__dirname, '..', '..', 'public', 'uploads');

let supabase = null;
if (config.supabase.url && config.supabase.serviceKey) {
  const { createClient } = require('@supabase/supabase-js');
  supabase = createClient(config.supabase.url, config.supabase.serviceKey, { auth: { persistSession: false } });
}

async function saveImage(file) {
  const ext = EXT[file.mimetype] || VIDEO_EXT[file.mimetype];
  if (!ext) throw new Error('Unsupported file type');
  const d = new Date();
  const name = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;

  if (supabase) {
    const { error } = await supabase.storage.from(config.supabase.bucket)
      .upload(name, file.buffer, { contentType: file.mimetype, cacheControl: '31536000', upsert: false });
    if (error) throw error;
    return supabase.storage.from(config.supabase.bucket).getPublicUrl(name).data.publicUrl;
  }
  const dest = path.join(localDir, name);
  await fs.promises.mkdir(path.dirname(dest), { recursive: true });
  await fs.promises.writeFile(dest, file.buffer);
  return `/uploads/${name}`;
}

module.exports = { saveImage, saveFile: saveImage, ACCEPTED_TYPES: Object.keys(EXT), VIDEO_TYPES: Object.keys(VIDEO_EXT), storageMode: supabase ? 'supabase' : 'local' };
