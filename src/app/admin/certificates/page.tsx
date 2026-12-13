'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import {
  Award,
  Cloud,
  Database,
  Edit2,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { UploadButton } from '@/lib/uploadthing';
import {
  adminFetch,
  formatAdminDate,
  getSourceMeta,
  isSafeImageSrc,
  toNullableString,
} from '../_components/admin-api';
import {
  ChipInput,
  ConfirmDialog,
  StudioBadge,
  StudioBanner,
  StudioEmptyState,
  StudioLoading,
  StudioModal,
  StudioPageHeader,
  studioInputClass,
  studioLabelClass,
  studioPrimaryBtnClass,
  studioSecondaryBtnClass,
} from '../_components/studio-ui';

interface CertificateRecord {
  id: string;
  name: string;
  issuer: string;
  issueDate: string | null;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  imageUrl: string | null;
  skills: string[] | null;
  featured: boolean;
  sortOrder: number | null;
  notionId: string | null;
  source: 'notion' | 'local';
}

interface CertFormState {
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  credentialId: string;
  credentialUrl: string;
  imageUrl: string;
  skills: string[];
  featured: boolean;
  sortOrder: string;
}

const EMPTY_CERT_FORM: CertFormState = {
  name: '',
  issuer: '',
  issueDate: '',
  expiryDate: '',
  credentialId: '',
  credentialUrl: '',
  imageUrl: '',
  skills: [],
  featured: false,
  sortOrder: '0',
};

export default function CertificatesAdminPage() {
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineForm, setInlineForm] = useState<CertFormState>(EMPTY_CERT_FORM);
  const [isSavingInline, setIsSavingInline] = useState(false);

  const [newCert, setNewCert] = useState<CertFormState>(EMPTY_CERT_FORM);
  const [deleteTarget, setDeleteTarget] = useState<CertificateRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminFetch<CertificateRecord[]>('/api/cms/certificates').then((res) => {
      if (!active) return;
      if (res.ok && Array.isArray(res.data)) {
        setCertificates(res.data);
      } else if (res.status !== 401) {
        setBanner({ type: 'error', text: res.error || 'Failed to load certificates.' });
      }
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleAddCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCert.name.trim() || !newCert.issuer.trim()) {
      setBanner({ type: 'error', text: 'Certificate name and issuer are required.' });
      return;
    }

    const sortOrderVal = Number.parseInt(newCert.sortOrder.trim() || '0', 10);
    setIsSaving(true);
    setBanner(null);

    const res = await adminFetch<CertificateRecord>('/api/cms/certificates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newCert.name.trim(),
        issuer: newCert.issuer.trim(),
        issueDate: toNullableString(newCert.issueDate),
        expiryDate: toNullableString(newCert.expiryDate),
        credentialId: toNullableString(newCert.credentialId),
        credentialUrl: toNullableString(newCert.credentialUrl),
        imageUrl: toNullableString(newCert.imageUrl),
        skills: newCert.skills,
        featured: newCert.featured,
        sortOrder: Number.isNaN(sortOrderVal) ? 0 : sortOrderVal,
      }),
    });

    if (res.ok && res.data) {
      setCertificates((prev) => [...prev, res.data as CertificateRecord]);
      setBanner({ type: 'success', text: `Added certificate "${res.data.name}".` });
      setShowAddModal(false);
      setNewCert(EMPTY_CERT_FORM);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to add certificate.' });
    }
    setIsSaving(false);
  };

  const startInlineEdit = (cert: CertificateRecord) => {
    setInlineEditId(cert.id);
    setInlineForm({
      name: cert.name,
      issuer: cert.issuer,
      issueDate: cert.issueDate ?? '',
      expiryDate: cert.expiryDate ?? '',
      credentialId: cert.credentialId ?? '',
      credentialUrl: cert.credentialUrl ?? '',
      imageUrl: cert.imageUrl ?? '',
      skills: Array.isArray(cert.skills) ? cert.skills : [],
      featured: Boolean(cert.featured),
      sortOrder: String(cert.sortOrder ?? 0),
    });
  };

  const handleSaveInline = async (certId: string) => {
    if (!inlineForm.name.trim() || !inlineForm.issuer.trim()) {
      setBanner({ type: 'error', text: 'Certificate name and issuer are required.' });
      return;
    }

    const sortOrderVal = Number.parseInt(inlineForm.sortOrder.trim() || '0', 10);
    setIsSavingInline(true);
    setBanner(null);

    const res = await adminFetch<CertificateRecord>('/api/cms/certificates', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: certId,
        name: inlineForm.name.trim(),
        issuer: inlineForm.issuer.trim(),
        issueDate: toNullableString(inlineForm.issueDate),
        expiryDate: toNullableString(inlineForm.expiryDate),
        credentialId: toNullableString(inlineForm.credentialId),
        credentialUrl: toNullableString(inlineForm.credentialUrl),
        imageUrl: toNullableString(inlineForm.imageUrl),
        skills: inlineForm.skills,
        featured: inlineForm.featured,
        sortOrder: Number.isNaN(sortOrderVal) ? 0 : sortOrderVal,
      }),
    });

    if (res.ok && res.data) {
      const updated = res.data;
      setCertificates((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setInlineEditId(null);
      setBanner({ type: 'success', text: `Updated certificate "${updated.name}".` });
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to update certificate.' });
    }
    setIsSavingInline(false);
  };

  const handleDeleteCertificate = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    const res = await adminFetch(
      `/api/cms/certificates?id=${encodeURIComponent(deleteTarget.id)}`,
      { method: 'DELETE' }
    );

    if (res.ok) {
      setCertificates((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      if (inlineEditId === deleteTarget.id) setInlineEditId(null);
      setBanner({ type: 'success', text: `Deleted certificate "${deleteTarget.name}".` });
      setDeleteTarget(null);
    } else if (res.status !== 401) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete certificate.' });
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        telemetry="CREDENTIALS // /api/cms/certificates"
        title="Certificates & Credentials"
        description="Manage verified certifications, inline edits, credential URLs, and certificate badge uploads."
        actions={
          <button
            type="button"
            onClick={() => {
              setNewCert({ ...EMPTY_CERT_FORM, sortOrder: String(certificates.length) });
              setShowAddModal(true);
            }}
            className={studioPrimaryBtnClass}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Certificate
          </button>
        }
      />

      <StudioBanner message={banner} onDismiss={() => setBanner(null)} />

      {isLoading ? (
        <StudioLoading label="Loading certificates…" />
      ) : certificates.length === 0 ? (
        <StudioEmptyState
          icon={<Award className="w-5 h-5" aria-hidden="true" />}
          title="No certificates added yet"
          description="Add industry certifications or sync credentials from Notion."
          action={
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className={studioPrimaryBtnClass}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Certificate
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {certificates.map((cert) => {
            const isEditing = inlineEditId === cert.id;
            const isLocal = cert.source === 'local';
            const sourceMeta = getSourceMeta(cert.source);

            if (isEditing) {
              return (
                <article
                  key={cert.id}
                  className="rounded-xl border border-[#5B8DEF]/45 bg-[#0c0d11] p-5 space-y-4 lg:col-span-2"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                    <div>
                      <span className="text-[11px] font-mono text-[#8FB2F5]">
                        INLINE EDIT // PUT /api/cms/certificates
                      </span>
                      <h2 className="text-sm font-semibold text-zinc-100 mt-0.5">
                        Editing: {cert.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInlineEditId(null)}
                      aria-label="Cancel inline edit"
                      className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor={`edit-name-${cert.id}`} className={studioLabelClass}>
                        Certificate Name *
                      </label>
                      <input
                        id={`edit-name-${cert.id}`}
                        type="text"
                        value={inlineForm.name}
                        onChange={(e) => setInlineForm({ ...inlineForm, name: e.target.value })}
                        className={studioInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-issuer-${cert.id}`} className={studioLabelClass}>
                        Issuer *
                      </label>
                      <input
                        id={`edit-issuer-${cert.id}`}
                        type="text"
                        value={inlineForm.issuer}
                        onChange={(e) => setInlineForm({ ...inlineForm, issuer: e.target.value })}
                        className={studioInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-issue-${cert.id}`} className={studioLabelClass}>
                        Issue Date
                      </label>
                      <input
                        id={`edit-issue-${cert.id}`}
                        type="date"
                        value={inlineForm.issueDate}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, issueDate: e.target.value })
                        }
                        className={studioInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-expiry-${cert.id}`} className={studioLabelClass}>
                        Expiry Date
                      </label>
                      <input
                        id={`edit-expiry-${cert.id}`}
                        type="date"
                        value={inlineForm.expiryDate}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, expiryDate: e.target.value })
                        }
                        className={studioInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-cred-id-${cert.id}`} className={studioLabelClass}>
                        Credential ID
                      </label>
                      <input
                        id={`edit-cred-id-${cert.id}`}
                        type="text"
                        value={inlineForm.credentialId}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, credentialId: e.target.value })
                        }
                        className={cn(studioInputClass, 'font-mono')}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-cred-url-${cert.id}`} className={studioLabelClass}>
                        Credential Verification URL
                      </label>
                      <input
                        id={`edit-cred-url-${cert.id}`}
                        type="url"
                        spellCheck={false}
                        value={inlineForm.credentialUrl}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, credentialUrl: e.target.value })
                        }
                        className={studioInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-img-url-${cert.id}`} className={studioLabelClass}>
                        Badge Image URL
                      </label>
                      <input
                        id={`edit-img-url-${cert.id}`}
                        type="text"
                        spellCheck={false}
                        value={inlineForm.imageUrl}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, imageUrl: e.target.value })
                        }
                        className={studioInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`edit-sort-${cert.id}`} className={studioLabelClass}>
                        Sort Order
                      </label>
                      <input
                        id={`edit-sort-${cert.id}`}
                        type="number"
                        value={inlineForm.sortOrder}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, sortOrder: e.target.value })
                        }
                        className={cn(studioInputClass, 'telemetry-num')}
                      />
                    </div>
                  </div>

                  <ChipInput
                    id={`edit-skills-${cert.id}`}
                    label="Validated Skills"
                    values={inlineForm.skills}
                    onChange={(next) => setInlineForm({ ...inlineForm, skills: next })}
                    placeholder="AWS, Security, Architecture…"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                    <label className="inline-flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inlineForm.featured}
                        onChange={(e) =>
                          setInlineForm({ ...inlineForm, featured: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#D99B4E]"
                      />
                      Featured certificate
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInlineEditId(null)}
                        disabled={isSavingInline}
                        className={studioSecondaryBtnClass}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveInline(cert.id)}
                        disabled={isSavingInline}
                        className={studioPrimaryBtnClass}
                      >
                        {isSavingInline ? (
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
                    </div>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={cert.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0d11] p-5 space-y-4 transition-colors hover:border-white/[0.15]"
              >
                <div className="flex items-start gap-4">
                  {isSafeImageSrc(cert.imageUrl) ? (
                    <Image
                      src={cert.imageUrl}
                      alt={cert.name}
                      width={64}
                      height={64}
                      unoptimized
                      className="h-16 w-16 rounded-lg border border-white/[0.08] object-cover bg-[#11131a] shrink-0"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-white/[0.08] bg-[#11131a] text-zinc-500 shrink-0">
                      <Award className="w-7 h-7" aria-hidden="true" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-zinc-100 truncate">
                          {cert.name}
                        </h2>
                        <p className="text-xs text-zinc-400 truncate">{cert.issuer}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startInlineEdit(cert)}
                          aria-label={`Edit ${cert.name}`}
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.07] hover:text-[#8FB2F5] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]"
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {isLocal && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cert)}
                            aria-label={`Delete ${cert.name}`}
                            className="rounded-md p-1.5 text-zinc-400 hover:bg-[#E26D69]/12 hover:text-[#EE9B98] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E26D69]"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <StudioBadge tone={sourceMeta.tone}>
                        {isLocal ? (
                          <Database className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Cloud className="w-3 h-3" aria-hidden="true" />
                        )}
                        {sourceMeta.label}
                      </StudioBadge>
                      {cert.featured && (
                        <StudioBadge tone="warning">
                          <Star className="w-3 h-3" aria-hidden="true" />
                          featured
                        </StudioBadge>
                      )}
                      {cert.credentialId && (
                        <span className="text-[11px] font-mono text-zinc-500 truncate">
                          id: {cert.credentialId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {Array.isArray(cert.skills) && cert.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {cert.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded border border-white/[0.08] bg-[#11131a] px-2 py-0.5 text-[11px] font-mono text-zinc-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs font-mono text-zinc-500">
                  <div className="flex flex-wrap gap-3 telemetry-num">
                    {cert.issueDate && <span>Issued {formatAdminDate(cert.issueDate)}</span>}
                    {cert.expiryDate && <span>Expires {formatAdminDate(cert.expiryDate)}</span>}
                  </div>
                  {cert.credentialUrl && (
                    <a
                      href={cert.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#8FB2F5] hover:text-white transition-colors"
                    >
                      Verify
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Certificate Modal */}
      <StudioModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Certificate"
        subtitle="POST /api/cms/certificates"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAddCertificate} className="space-y-4">
          <div>
            <label htmlFor="cert-name" className={studioLabelClass}>
              Certificate Name *
            </label>
            <input
              id="cert-name"
              type="text"
              autoComplete="off"
              value={newCert.name}
              onChange={(e) => setNewCert({ ...newCert, name: e.target.value })}
              placeholder="AWS Solutions Architect – Associate…"
              className={studioInputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="cert-issuer" className={studioLabelClass}>
              Issuing Organization *
            </label>
            <input
              id="cert-issuer"
              type="text"
              autoComplete="off"
              value={newCert.issuer}
              onChange={(e) => setNewCert({ ...newCert, issuer: e.target.value })}
              placeholder="Amazon Web Services…"
              className={studioInputClass}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="cert-issue-date" className={studioLabelClass}>
                Issue Date
              </label>
              <input
                id="cert-issue-date"
                type="date"
                value={newCert.issueDate}
                onChange={(e) => setNewCert({ ...newCert, issueDate: e.target.value })}
                className={studioInputClass}
              />
            </div>
            <div>
              <label htmlFor="cert-expiry-date" className={studioLabelClass}>
                Expiry Date
              </label>
              <input
                id="cert-expiry-date"
                type="date"
                value={newCert.expiryDate}
                onChange={(e) => setNewCert({ ...newCert, expiryDate: e.target.value })}
                className={studioInputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="cert-cred-id" className={studioLabelClass}>
                Credential ID
              </label>
              <input
                id="cert-cred-id"
                type="text"
                autoComplete="off"
                value={newCert.credentialId}
                onChange={(e) => setNewCert({ ...newCert, credentialId: e.target.value })}
                placeholder="AWS-12345…"
                className={cn(studioInputClass, 'font-mono')}
              />
            </div>
            <div>
              <label htmlFor="cert-sort" className={studioLabelClass}>
                Sort Order
              </label>
              <input
                id="cert-sort"
                type="number"
                value={newCert.sortOrder}
                onChange={(e) => setNewCert({ ...newCert, sortOrder: e.target.value })}
                className={cn(studioInputClass, 'telemetry-num')}
              />
            </div>
          </div>

          <div>
            <label htmlFor="cert-cred-url" className={studioLabelClass}>
              Credential URL
            </label>
            <input
              id="cert-cred-url"
              type="url"
              spellCheck={false}
              autoComplete="off"
              value={newCert.credentialUrl}
              onChange={(e) => setNewCert({ ...newCert, credentialUrl: e.target.value })}
              placeholder="https://credly.com/badges/…"
              className={studioInputClass}
            />
          </div>

          <ChipInput
            id="cert-skills"
            label="Skills Covered"
            values={newCert.skills}
            onChange={(next) => setNewCert({ ...newCert, skills: next })}
            placeholder="Cloud Architecture, IAM…"
          />

          <div className="space-y-2">
            <span className={studioLabelClass}>Certificate Badge Image</span>
            {isSafeImageSrc(newCert.imageUrl) ? (
              <div className="relative rounded-lg border border-white/[0.1] bg-[#11131a] p-2">
                <Image
                  src={newCert.imageUrl}
                  alt="Certificate badge preview"
                  width={320}
                  height={128}
                  unoptimized
                  className="h-32 w-full rounded object-cover"
                />
                <button
                  type="button"
                  onClick={() => setNewCert({ ...newCert, imageUrl: '' })}
                  aria-label="Remove certificate image"
                  className="absolute top-3 right-3 rounded-full bg-[#0c0d11]/90 border border-white/[0.15] p-1 text-zinc-200 hover:text-[#EE9B98] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <UploadButton
                endpoint="certificateImage"
                onClientUploadComplete={(res) => {
                  const url = res?.[0]?.url || res?.[0]?.serverData?.url;
                  if (url) {
                    setNewCert((prev) => ({ ...prev, imageUrl: url }));
                  }
                }}
                onUploadError={(error) => {
                  setBanner({ type: 'error', text: error.message });
                }}
              />
            )}
            <input
              type="text"
              aria-label="Certificate Image URL"
              spellCheck={false}
              value={newCert.imageUrl}
              onChange={(e) => setNewCert({ ...newCert, imageUrl: e.target.value })}
              placeholder="Or paste image URL…"
              className={studioInputClass}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={newCert.featured}
              onChange={(e) => setNewCert({ ...newCert, featured: e.target.checked })}
              className="h-4 w-4 rounded border-white/20 bg-[#11131a] accent-[#D99B4E]"
            />
            Featured certificate
          </label>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className={studioSecondaryBtnClass}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !newCert.name.trim() || !newCert.issuer.trim()}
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
                  Add Certificate
                </>
              )}
            </button>
          </div>
        </form>
      </StudioModal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Certificate"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" issued by ${deleteTarget.issuer}?`
            : ''
        }
        isProcessing={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteCertificate}
      />
    </div>
  );
}
