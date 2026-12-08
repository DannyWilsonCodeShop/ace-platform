/**
 * Client demo API (ACE-DemoHandler behind the HTTP API Gateway).
 * Direct fetch with the Cognito access token. Never uses aws-amplify generateClient.
 */
import { fetchAuthSession } from 'aws-amplify/auth';
import { BOOKING_API } from './bookingApi';

export interface DemoImage { key: string; alt: string; url: string }
export type DemoSliderHandle = 'elf' | 'pumpkin' | 'default';
export interface DemoTheme { id: string; name: string; key: string; alt: string; url: string; sliderHandle?: DemoSliderHandle; swatch?: { key: string; alt: string; url?: string } }
export interface DemoScene {
  id: string;
  name: string;
  aspect: '4:5' | '4:3';
  before: DemoImage;
  themes: DemoTheme[];
  previewThemeId?: string;
}
export interface DemoPhase { name: string; includes: string; price: string }
export interface DemoPaymentOption { phase: string; options: string[]; note?: string }
export interface DemoCoverTier {
  name: string;
  tagline: string;
  price: string;
  priceNote: string;
  includes: string[];
  bestFor: string;
  recommended?: boolean;
}
export interface DemoCoverGroup { name: string; intro: string; note?: string; tiers: DemoCoverTier[] }
export interface DemoCoverStat { value: string; label: string }
export interface DemoCoverStep { title: string; text: string }
export interface DemoCoverValue {
  eyebrow: string;
  heading: string;
  text: string;
  stats: DemoCoverStat[];
  source: string;
  steps: DemoCoverStep[];
}
export interface DemoCoverPoint { title: string; text: string }
export interface DemoCoverOwnership { heading: string; intro: string; items: DemoCoverPoint[] }
export interface DemoCoverCostRow { item: string; estimate: string; note?: string }
export interface DemoCoverCosts { heading: string; intro: string; rows: DemoCoverCostRow[]; note: string }
export interface DemoCoverTimelineStep { when: string; what: string; due: string }
export interface DemoCoverDuration { name: string; duration: string; payments: string }
export interface DemoCoverTimeline {
  heading: string;
  intro: string;
  startNote: string;
  path: DemoCoverTimelineStep[];
  durations: DemoCoverDuration[];
  note: string;
}
export interface DemoCover {
  mark: string;
  headline: string;
  headlineAccent?: string;
  lede: string;
  tile: { label: string; title: string; description: string };
  note: string;
  value: DemoCoverValue;
  investment: {
    eyebrow: string;
    heading: string;
    intro: string;
    lead: string;
    freeDemo: { label: string; price: string; text: string };
    groups: DemoCoverGroup[];
    ongoing: { title?: string; text: string; points?: string[] };
    ownership?: DemoCoverOwnership;
    costs?: DemoCoverCosts;
    why: { heading: string; text: string; points: DemoCoverPoint[] };
    nextStep: { title?: string; text: string };
    cta: { label: string; subject: string };
    terms: string[];
    timeline?: DemoCoverTimeline;
  };
}
export interface DemoBrandColors {
  background: string;
  surface: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  accent: string;
  gold: string;
}
export interface DemoBrand {
  wordmark: string;
  tagline: string;
  subTagline?: string;
  howItWorks: string;
  colors: DemoBrandColors;
  font: 'script' | 'default';
  stripes: boolean;
  sliderHandle?: DemoSliderHandle;
  handleImages?: { elf?: DemoHandleImage; pumpkin?: DemoHandleImage };
}
export interface DemoHandleImage { key: string; alt: string; url?: string }
export interface Demo {
  brand?: DemoBrand;
  demoId?: string;
  title: string;
  preparedFor: string;
  date: string;
  summary: string;
  cover?: DemoCover;
  ask?: { heading?: string; text: string; steps: string[]; outcome: string };
  phases?: DemoPhase[];
  estimateNote?: string;
  scopeNote?: string;
  paymentOptions?: DemoPaymentOption[];
  ongoing?: string;
  contact: { name: string; company: string; email: string };
  before: DemoImage;
  themes: DemoTheme[];
  scenes?: DemoScene[];
  previewThemeId: string;
  expiresIn?: number;
}
export interface DemoSummary { demoId: string; title: string; viewerCount: number; leadId?: string | null }

export class DemoApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'DemoApiError';
    this.status = status;
  }
}

const NETWORK_MESSAGE = "Couldn't reach the server. Check your connection and try again.";

function messageFor(status: number): string {
  if (status === 401) return 'Your session has ended. Please sign in again.';
  if (status === 403) return "You don't have access to this demo.";
  if (status === 404) return "This demo isn't available.";
  return 'Something went wrong. Please try again.';
}

async function call(path: string): Promise<any> {
  let res: Response;
  try {
    const session = await fetchAuthSession();
    const token = session.tokens?.accessToken?.toString() || '';
    res = await fetch(`${BOOKING_API}/demo/${path}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new DemoApiError(0, NETWORK_MESSAGE);
  }
  if (!res.ok) throw new DemoApiError(res.status, messageFor(res.status));
  try {
    const json = await res.json();
    return json;
  } catch {
    throw new DemoApiError(500, messageFor(500));
  }
}

/** The demo granted to the signed-in user, or null when there is none. */
export async function getMyDemo(): Promise<Demo | null> {
  try {
    return (await call('client/mine')).demo as Demo;
  } catch (e) {
    if (e instanceof DemoApiError && e.status === 404) return null;
    throw e;
  }
}

export async function listDemos(): Promise<DemoSummary[]> {
  return (await call('admin/list')).demos as DemoSummary[];
}

export async function getDemo(demoId: string): Promise<Demo> {
  return (await call(`admin/get?demoId=${encodeURIComponent(demoId)}`)).demo as Demo;
}

/** Refetches the demo at most once per instance, for expired presigned image links. */
export function makeImageRefresher(load: () => Promise<Demo>) {
  let used = false;
  return async function refreshOnce(): Promise<Demo | null> {
    if (used) return null;
    used = true;
    return load();
  };
}
