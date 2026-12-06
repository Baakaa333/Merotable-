import mongoose from 'mongoose';

const showcaseItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const siteConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    heroBadge: { type: String, default: 'QR Ordering · Table Management · Real-Time' },
    heroTitle: { type: String, default: 'Every table,' },
    heroHighlight: { type: String, default: 'perfectly served.' },
    heroSubtitle: {
      type: String,
      default:
        'Seamless QR dining for modern restaurants and cafés — guests scan to browse and order from their phone while your kitchen and floor stay effortlessly in sync.',
    },
    aboutTitle: { type: String, default: 'Built in Itahari for modern hospitality' },
    aboutLocation: { type: String, default: 'Itahari, Sunsari, Nepal' },
    aboutDescription: {
      type: String,
      default:
        'Based in Itahari, Nepal, we craft fast, reliable digital ordering and table management software for local cafés, dining rooms, and busy kitchens. Our mission is to help hospitality teams serve faster, reduce errors, and deliver a calmer, more memorable guest experience without complicated hardware.',
    },
    clients: {
      type: [showcaseItemSchema],
      default: [{ name: 'Brewkul', subtitle: 'Café & Dining', location: 'Itahari, Nepal' }],
    },
    kitchens: {
      type: [showcaseItemSchema],
      default: [{ name: 'Brewkul Kitchen', subtitle: 'Live KDS & Bar Station', location: 'Itahari, Nepal' }],
    },
    contact: {
      whatsappNumber: { type: String, default: '+977 98XXXXXXXX' },
      whatsappUrl: { type: String, default: 'https://wa.me/9779800000000' },
      instagramHandle: { type: String, default: '@merotable' },
      instagramUrl: { type: String, default: 'https://instagram.com/merotable' },
      facebookName: { type: String, default: 'MeroTable' },
      facebookUrl: { type: String, default: 'https://facebook.com/merotable' },
      email: { type: String, default: 'hello@merotable.com' },
      location: { type: String, default: 'Itahari, Sunsari, Nepal' },
    },
    footerNote: { type: String, default: 'Based in Itahari, Nepal · Crafted for modern hospitality.' },
  },
  { timestamps: true }
);

export async function getOrCreateSiteConfig() {
  let doc = await SiteConfig.findOne({ key: 'main' }).lean();
  if (!doc) {
    doc = (await SiteConfig.create({ key: 'main' })).toObject();
  }
  return doc;
}

const SiteConfig = mongoose.model('SiteConfig', siteConfigSchema);
export default SiteConfig;
