import {
  Broadcast,
  LockKey,
  Planet,
  ShieldCheck,
  TreeEvergreen,
  UserCheck,
} from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import type { UserProfile } from '../types/api';
import { DoubleBezelCard } from './DoubleBezelCard';
import { MotionButton } from './MotionButton';

interface LoginPortalProps {
  onSuccess: (token: string, user: UserProfile) => void;
}

const DEMO_ACCOUNTS = [
  {
    label: 'Administrator',
    email: 'admin@forestshield.org',
    pass: 'ForestAdmin!2026',
    scope: 'Full platform, users, alert rules & regions',
  },
  {
    label: 'Forest Researcher',
    email: 'researcher@forestshield.org',
    pass: 'ForestResearch!2026',
    scope: 'Create regions, run NDVI & K-means, PDF reports',
  },
  {
    label: 'Monitoring Officer',
    email: 'officer@forestshield.org',
    pass: 'ForestOfficer!2026',
    scope: 'Inspect regions, verify alerts & download reports',
  },
];

export function LoginPortal({ onSuccess }: LoginPortalProps) {
  const [email, setEmail] = useState('admin@forestshield.org');
  const [password, setPassword] = useState('ForestAdmin!2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email, password);
      onSuccess(res.access_token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-[100dvh] bg-[#0B1410] text-[#F3F6F1] flex items-center px-4 py-12 lg:px-10">
      <div className="fs-ambient-backdrop" />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
        {/* Left: Editorial Intro + Sign-In Card */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.32, 0.72, 0, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-[#111F18] px-3.5 py-1.5 ring-1 ring-[#F3F6F1]/12">
            <span className="h-2 w-2 rounded-full bg-[#10B981] animate-pulse" />
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#F3F6F1]/80">
              Copernicus Sentinel-2 L2A
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981]/15 ring-1 ring-[#10B981]/35 text-[#10B981]">
                <TreeEvergreen size={22} weight="duotone" />
              </div>
              <span className="text-xl font-bold tracking-tight">ForestShield</span>
            </div>
            <h1 className="text-4xl font-bold tracking-tight leading-[1.08] md:text-5xl">
              Precision canopy intelligence, verified in the field.
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#F3F6F1]/70">
              Automated Red/NIR NDVI computation, Elbow-validated K-means change
              clustering, and auditable deforestation alerts built for conservation teams.
            </p>
          </div>

          <DoubleBezelCard innerClassName="p-6 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-[#F3F6F1]/80"
                >
                  Work Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#0B1410] px-3.5 py-2.5 text-sm text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 placeholder:text-[#F3F6F1]/35 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  placeholder="name@forestshield.org"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-[#F3F6F1]/80"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-[#0B1410] px-3.5 py-2.5 text-sm text-[#F3F6F1] ring-1 ring-[#F3F6F1]/14 placeholder:text-[#F3F6F1]/35 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  placeholder="Enter password"
                />
              </div>

              {error && (
                <div className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 ring-1 ring-rose-400/25">
                  {error}
                </div>
              )}

              <MotionButton
                type="submit"
                disabled={loading}
                withTrailingCircle
                className="w-full"
              >
                {loading ? 'Authenticating...' : 'Enter Monitoring Platform'}
              </MotionButton>
            </form>

            <div className="border-t border-[#F3F6F1]/10 pt-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#F3F6F1]/55">
                <UserCheck size={14} className="text-[#10B981]" />
                <span>Quick Role Demo Access</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                    className={`rounded-xl p-2.5 text-left transition-all cursor-pointer ring-1 ${
                      email === acc.email
                        ? 'bg-[#10B981]/12 ring-[#10B981]/50 text-[#F3F6F1]'
                        : 'bg-[#0B1410]/70 ring-[#F3F6F1]/10 text-[#F3F6F1]/75 hover:ring-[#F3F6F1]/25'
                    }`}
                  >
                    <div className="text-xs font-semibold">{acc.label}</div>
                    <div className="mt-0.5 text-[10px] leading-snug text-[#F3F6F1]/55">
                      {acc.scope}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </DoubleBezelCard>
        </motion.div>

        {/* Right: Orbital Sentinel-2 Telemetry Canvas */}
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.75, delay: 0.12, ease: [0.32, 0.72, 0, 1] }}
          className="lg:col-span-6"
        >
          <DoubleBezelCard innerClassName="relative overflow-hidden p-8 space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono text-[#10B981]">
                <Broadcast size={16} weight="duotone" />
                <span>ORBITAL PIPELINE TELEMETRY</span>
              </div>
              <span className="rounded-full bg-[#10B981]/15 px-2.5 py-1 font-mono text-[10px] text-[#10B981]">
                fs-kmeans-v1.2.0
              </span>
            </div>

            {/* Animated Orbital Rings & Spectral Grid */}
            <div className="relative mx-auto flex h-64 w-64 items-center justify-center">
              <motion.div
                animate={reduce ? undefined : { rotate: 360 }}
                transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border border-dashed border-[#10B981]/30"
              />
              <motion.div
                animate={reduce ? undefined : { rotate: -360 }}
                transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-6 rounded-full border border-[#F3F6F1]/15"
              />
              <motion.div
                animate={reduce ? undefined : { scale: [1, 1.06, 1] }}
                transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                className="flex h-32 w-32 flex-col items-center justify-center rounded-full bg-[#10B981]/12 ring-1 ring-[#10B981]/40 text-center"
              >
                <Planet size={32} weight="duotone" className="text-[#10B981]" />
                <span className="mt-1 font-mono text-[11px] text-[#F3F6F1]">
                  NDVI + ML
                </span>
                <span className="font-mono text-[10px] text-[#10B981]">
                  10m / px
                </span>
              </motion.div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-[#F3F6F1]/10 pt-6">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#F3F6F1]/50">
                  Index
                </div>
                <div className="mt-1 text-sm font-semibold text-[#F3F6F1]">
                  (NIR - Red)
                </div>
                <div className="text-xs text-[#10B981]">SCL Cloud-Masked</div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#F3F6F1]/50">
                  Clustering
                </div>
                <div className="mt-1 text-sm font-semibold text-[#F3F6F1]">
                  K-Means + Elbow
                </div>
                <div className="text-xs text-[#10B981]">Candidate Polygons</div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#F3F6F1]/50">
                  Security
                </div>
                <div className="mt-1 flex items-center gap-1 text-sm font-semibold text-[#F3F6F1]">
                  <ShieldCheck size={15} className="text-[#10B981]" />
                  <span>RBAC</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-[#F3F6F1]/65">
                  <LockKey size={12} />
                  <span>JWT Guarded</span>
                </div>
              </div>
            </div>
          </DoubleBezelCard>
        </motion.div>
      </div>
    </div>
  );
}
