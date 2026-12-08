'use strict';
// Column whitelist shared by the JSON store and the PostgreSQL store.
// json: true marks JSONB columns (arrays/objects).
const tables = {
  tours: {
    columns: ['id', 'slug', 'title', 'country', 'destination', 'category', 'duration_days', 'price_usd',
      'summary', 'description', 'highlights', 'itinerary', 'includes', 'excludes', 'cover_image',
      'gallery', 'featured', 'active', 'owner_id', 'group_size', 'style', 'transport', 'badge', 'arrival_info', 'departure_info', 'created_at', 'updated_at'],
    json: ['highlights', 'itinerary', 'includes', 'excludes', 'gallery'],
  },
  posts: {
    columns: ['id', 'slug', 'title', 'category', 'excerpt', 'content', 'cover_image', 'images', 'author',
      'published', 'published_at', 'created_at', 'updated_at'],
    json: ['images'],
  },
  // Public questions about a tour ("Inquiries" tab). Shown once answered.
  tour_questions: { columns: ['id', 'tour_id', 'name', 'email', 'question', 'answer', 'answered_by', 'status', 'created_at', 'answered_at'], json: [] },
  comments: { columns: ['id', 'post_id', 'name', 'email', 'body', 'status', 'created_at'], json: [] },
  reviews: {
    columns: ['id', 'name', 'email', 'country', 'rating', 'title', 'body', 'tour_id', 'status', 'created_at'],
    json: [],
  },
  bookings: {
    columns: ['id', 'reference', 'full_name', 'email', 'phone', 'tour_id', 'tour_title', 'travel_date',
      'adults', 'children', 'special_requests', 'status', 'created_at', 'updated_at'],
    json: [],
  },
  messages: {
    columns: ['id', 'name', 'email', 'phone', 'subject', 'type', 'body', 'is_read', 'replies', 'created_at'],
    json: ['replies'],
  },
  // Staff and partner operators. role: 'admin' | 'operator'. status: 'pending' | 'approved' | 'rejected' | 'suspended'.
  admins: {
    columns: ['id', 'email', 'name', 'role', 'status', 'title', 'company', 'phone', 'photo', 'bio', 'website',
      'show_on_site', 'sort_order', 'password_hash', 'created_at', 'updated_at'],
    json: [],
  },
  // Key/value settings: 'site' (images and text) and 'email' (mail account).
  settings: { columns: ['id', 'value', 'updated_at'], json: ['value'] },
};

function pick(table, data) {
  const def = tables[table];
  if (!def) throw new Error(`Unknown table ${table}`);
  const out = {};
  for (const k of Object.keys(data)) if (def.columns.includes(k) && data[k] !== undefined) out[k] = data[k];
  return out;
}

module.exports = { tables, pick };
