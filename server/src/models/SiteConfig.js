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
    heroBadge: { type: String, default: 'QR ordering and table service' },
    heroTitle: { type: String, default: 'QR ordering from table' },
    heroHighlight: { type: String, default: 'straight to the kitchen' },
    heroSubtitle: {
      type: String,
      default:
        'Guests scan a tabletop QR code to browse the menu and order from their phone while kitchen displays and floor staff update in real time.',
    },
    aboutTitle: { type: String, default: 'Built in Itahari for everyday service' },
    aboutLocation: { type: String, default: 'Itahari, Sunsari, Nepal' },
    aboutDescription: {
      type: String,
      default:
        'Based in Itahari, Nepal, MeroTable builds fast QR ordering and table management software for cafés, dining rooms, and busy kitchens. It runs on any phone or tablet in NPR with no proprietary hardware.',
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
      whatsappNumber: { type: String, default: '+977 980-000-0000' },
      whatsappUrl: { type: String, default: 'https://wa.me/9779800000000' },
      instagramHandle: { type: String, default: '@merotable' },
      instagramUrl: { type: String, default: 'https://instagram.com/merotable' },
      facebookName: { type: String, default: 'MeroTable' },
      facebookUrl: { type: String, default: 'https://facebook.com/merotable' },
      email: { type: String, default: 'hello@merotable.com' },
      location: { type: String, default: 'Itahari, Sunsari, Nepal' },
    },
    footerNote: { type: String, default: 'Based in Itahari, Nepal' },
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
