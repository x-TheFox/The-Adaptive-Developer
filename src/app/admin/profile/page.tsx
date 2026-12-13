'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Save,
  User,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { UploadButton, UploadDropzone } from '@/lib/uploadthing';
import {
  adminFetch,
  isSafeImageSrc,
  toNullableString,
} from '../_components/admin-api';
import {
  StudioBanner,
  StudioCard,
  StudioLoading,
  StudioPageHeader,
  studioInputClass,
  studioLabelClass,
  studioMonoHintClass,
  studioPrimaryBtnClass,
} from '../_components/studio-ui';

interface ProfileRecord {
  id: string;
  name: string;
  email: string | null;
  bio: string | null;
  shortBio: string | null;
  profileImageUrl: string | null;
  resumeUrl: string | null;
  socialLinks: Record<string, string>;
  location: string | null;
  available: boolean;
}

const SOCIAL_PLATFORMS = [
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/username…' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username…' },
  { key: 'twitter', label: 'Twitter / X', placeholder: 'https://x.com/username…' },
  { key: 'website', label: 'Website', placeholder: 'https://yourdomain.com…' },
];

export default function ProfileAdminPage() {
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<ProfileRecord>('/api/cms/profile').then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setProfile({
          ...res.data,
          socialLinks: res.data.socialLinks ?? {},
        });
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load profile.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!profile) return;

    if (!profile.name.trim()) {
      setBanner({ type: 'error', text: 'Display name is required.' });
      return;
    }

    setIsSaving(true);
    setBanner(null);

    const cleanedLinks: Record<string, string> = {};
    for (const [key, val] of Object.entries(profile.socialLinks || {})) {
      const trimmed = typeof val === 'string' ? val.trim() : '';
      if (trimmed) {
        cleanedLinks[key] = trimmed;
      }
    }

    const payload = {
      name: profile.name.trim(),
      email: toNullableString(profile.email),
      bio: toNullableString(profile.bio),
      shortBio: toNullableString(profile.shortBio),
      profileImageUrl: toNullableString(profile.profileImageUrl),
      resumeUrl: toNullableString(profile.resumeUrl),
      socialLinks: cleanedLinks,
      location: toNullableString(profile.location),
      available: Boolean(profile.available),
    };

    const res = await adminFetch<ProfileRecord>('/api/cms/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (res.ok && res.data) {
      setProfile({
        ...res.data,
        socialLinks: res.data.socialLinks ?? {},
      });
      setBanner({ type: 'success', text: 'Profile saved successfully.' });
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to save profile.' });
    }
    setIsSaving(false);
  };

  const updateField = <K extends keyof ProfileRecord>(field: K, value: ProfileRecord[K]) => {
    setProfile((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const updateSocialLink = (platform: string, url: string) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            socialLinks: {
              ...prev.socialLinks,
              [platform]: url,
            },
          }
        : prev
    );
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="IDENTITY // /api/cms/profile"
        title="Profile & Identity"
        description="Manage site owner contact details, availability status, social links, avatar, and downloadable resume."
        actions={
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || isLoading || !profile}
            className={studioPrimaryBtnClass}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                Save Changes
              </>
            )}
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {isLoading || !profile ? (
        <StudioLoading label="Loading profile configuration…" />
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <StudioCard
              title="Basic Information"
              telemetry="OWNER METADATA"
              className="lg:col-span-8"
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="profile-name" className={studioLabelClass}>
                      Full Name *
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      autoComplete="name"
                      value={profile.name || ''}
                      onChange={(e) => updateField('name', e.target.value)}
                      placeholder="Sam Adrian…"
                      className={studioInputClass}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-email" className={studioLabelClass}>
                      Contact Email
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      spellCheck={false}
                      autoComplete="email"
                      value={profile.email || ''}
                      onChange={(e) => updateField('email', e.target.value)}
                      placeholder="you@domain.com…"
                      className={studioInputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="profile-location" className={studioLabelClass}>
                      Location
                    </label>
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500"
                        aria-hidden="true"
                      />
                      <input
                        id="profile-location"
                        type="text"
                        autoComplete="off"
                        value={profile.location || ''}
                        onChange={(e) => updateField('location', e.target.value)}
                        placeholder="Chennai, IN…"
                        className={cn(studioInputClass, 'pl-9')}
                      />
                    </div>
                  </div>

                  <div>
                    <span className={studioLabelClass}>Work Availability</span>
                    <button
                      type="button"
                      onClick={() => updateField('available', !profile.available)}
                      aria-pressed={profile.available}
                      className={cn(
                        'w-full flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                        profile.available
                          ? 'border-[#3ECF8E]/35 bg-[#3ECF8E]/10 text-[#74DFB0]'
                          : 'border-white/[0.1] bg-[#11131a] text-zinc-400 hover:text-zinc-200'
                      )}
                    >
                      <span>{profile.available ? 'Available for opportunities' : 'Unavailable'}</span>
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="profile-short-bio" className={studioLabelClass}>
                    Short Bio (Hero Subtitle)
                  </label>
                  <input
                    id="profile-short-bio"
                    type="text"
                    autoComplete="off"
                    value={profile.shortBio || ''}
                    onChange={(e) => updateField('shortBio', e.target.value)}
                    placeholder="Full-stack engineer crafting adaptive web and AI systems…"
                    className={studioInputClass}
                  />
                </div>

                <div>
                  <label htmlFor="profile-bio" className={studioLabelClass}>
                    Full Bio
                  </label>
                  <textarea
                    id="profile-bio"
                    rows={5}
                    value={profile.bio || ''}
                    onChange={(e) => updateField('bio', e.target.value)}
                    placeholder="Longer narrative shared across About and AI chat context…"
                    className={studioInputClass}
                  />
                </div>
              </div>
            </StudioCard>

            {/* Avatar / Portrait */}
            <StudioCard
              title="Profile Portrait"
              telemetry="4MB MAX"
              className="lg:col-span-4"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  {isSafeImageSrc(profile.profileImageUrl) ? (
                    <div className="relative shrink-0">
                      <Image
                        src={profile.profileImageUrl}
                        alt={profile.name || 'Profile avatar'}
                        width={72}
                        height={72}
                        unoptimized
                        className="h-18 w-18 rounded-xl border border-white/[0.12] object-cover bg-[#11131a]"
                      />
                      <button
                        type="button"
                        onClick={() => updateField('profileImageUrl', null)}
                        aria-label="Clear profile image"
                        className="absolute -top-1.5 -right-1.5 rounded-full border border-white/[0.15] bg-[#0c0d11] p-1 text-zinc-300 hover:text-[#EE9B98] cursor-pointer"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex h-18 w-18 items-center justify-center rounded-xl border border-white/[0.08] bg-[#11131a] text-zinc-500 shrink-0">
                      <User className="w-7 h-7" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-zinc-200">Avatar Image</p>
                    <p className={studioMonoHintClass}>Upload or provide image URL</p>
                  </div>
                </div>

                <UploadButton
                  endpoint="profileImage"
                  onClientUploadComplete={(res) => {
                    const url = res?.[0]?.url || res?.[0]?.serverData?.url;
                    if (url) {
                      updateField('profileImageUrl', url);
                      setBanner({
                        type: 'success',
                        text: 'Profile image uploaded. Click Save Changes to persist.',
                      });
                    }
                  }}
                  onUploadError={(error) => {
                    setBanner({ type: 'error', text: `Upload failed: ${error.message}` });
                  }}
                />

                <div>
                  <label htmlFor="profile-image-url" className={studioLabelClass}>
                    Portrait URL
                  </label>
                  <input
                    id="profile-image-url"
                    type="text"
                    spellCheck={false}
                    autoComplete="off"
                    value={profile.profileImageUrl || ''}
                    onChange={(e) => updateField('profileImageUrl', e.target.value)}
                    placeholder="https://… or /avatar.png…"
                    className={studioInputClass}
                  />
                </div>
              </div>
            </StudioCard>
          </div>

          {/* Social Links */}
          <StudioCard
            title="Social & External Links"
            telemetry="PUBLIC HANDLES"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SOCIAL_PLATFORMS.map((platform) => (
                <div key={platform.key}>
                  <label htmlFor={`social-${platform.key}`} className={studioLabelClass}>
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                      {platform.label}
                    </span>
                  </label>
                  <input
                    id={`social-${platform.key}`}
                    type="url"
                    spellCheck={false}
                    autoComplete="off"
                    value={profile.socialLinks?.[platform.key] || ''}
                    onChange={(e) => updateSocialLink(platform.key, e.target.value)}
                    placeholder={platform.placeholder}
                    className={studioInputClass}
                  />
                </div>
              ))}
            </div>
          </StudioCard>

          {/* Resume Upload */}
          <StudioCard title="Resume Document" telemetry="PDF / DOCX · 8MB MAX">
            <div className="space-y-4">
              {profile.resumeUrl && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#11131a] px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[#74DFB0] shrink-0" aria-hidden="true" />
                    <span className="text-xs font-mono text-zinc-300 truncate">
                      {profile.resumeUrl}
                    </span>
                  </div>
                  <a
                    href={profile.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-mono text-[#8FB2F5] hover:text-white transition-colors shrink-0"
                  >
                    Open Resume
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}

              <UploadDropzone
                endpoint="resumeFile"
                onClientUploadComplete={(res) => {
                  const url = res?.[0]?.url || res?.[0]?.serverData?.url;
                  if (url) {
                    updateField('resumeUrl', url);
                    setBanner({
                      type: 'success',
                      text: 'Resume uploaded. Click Save Changes to persist.',
                    });
                  } else {
                    setBanner({
                      type: 'error',
                      text: 'Upload succeeded but no file URL was returned.',
                    });
                  }
                }}
                onUploadError={(error) => {
                  setBanner({ type: 'error', text: `Upload failed: ${error.message}` });
                }}
                onUploadBegin={(name) => {
                  setBanner({ type: 'success', text: `Uploading ${name}…` });
                }}
              />

              <div>
                <label htmlFor="profile-resume-url" className={studioLabelClass}>
                  Direct Resume URL or Path
                </label>
                <input
                  id="profile-resume-url"
                  type="text"
                  spellCheck={false}
                  autoComplete="off"
                  value={profile.resumeUrl || ''}
                  onChange={(e) => updateField('resumeUrl', e.target.value)}
                  placeholder="https://… or /resume.pdf…"
                  className={studioInputClass}
                />
              </div>
            </div>
          </StudioCard>
        </form>
      )}
    </div>
  );
}
