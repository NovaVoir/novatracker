'use client'

import { useState } from 'react'

const BORDER = '#1a1a1a'
const BG = '#0a0a0a'
const CARD = '#111'
const TEXT = '#e5e5e5'
const MUTED = '#777'
const RED = '#ef4444'
const AMBER = '#f59e0b'
const GREEN = '#22c55e'
const BLUE = '#3b82f6'
const PURPLE = '#8b5cf6'
const ORANGE = '#f97316'

// Session colours — always consistent across every phase
const S1 = PURPLE   // Session 1: Content / Scheduling
const S2 = BLUE     // Session 2: First engagement block
const S3 = ORANGE   // Session 3: Second engagement block

type Section = { id: string; label: string; short: string }

const SECTIONS: Section[] = [
  { id: 'adspower',      label: 'AdsPower Protocol',                short: '1' },
  { id: 'golden-rule',   label: 'The Golden Rule',                  short: '2' },
  { id: 'health-check',  label: 'Account Health Check',             short: '3' },
  { id: 'warmup',        label: 'New Account Warm-Up',              short: '4' },
  { id: 'reactivation',  label: 'Established Account Reactivation', short: '5' },
  { id: 'daily-sop',     label: 'Daily SOP',                        short: '6' },
  { id: 'caption-rules', label: 'Caption & Content Rules',          short: '7' },
  { id: 'weekly-review', label: 'Weekly Review',                    short: '8' },
  { id: 'quick-ref',     label: 'Quick Reference',                  short: '9' },
]

function SectionHeading({ number, title, color = BLUE }: { number: string; title: string; color?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8, background: color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 14, fontWeight: 800, color: '#fff', flexShrink: 0,
      }}>{number}</div>
      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: TEXT }}>{title}</h2>
    </div>
  )
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 20, ...style }}>
      {children}
    </div>
  )
}

function Callout({ color, icon, children }: { color: string; icon: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: `${color}15`, border: `1px solid ${color}40`,
      borderLeft: `4px solid ${color}`, borderRadius: 8,
      padding: '14px 18px', margin: '12px 0',
    }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>
        <div style={{ color: TEXT, fontSize: 13, lineHeight: 1.6 }}>{children}</div>
      </div>
    </div>
  )
}

function StepList({ steps, color = BLUE }: { steps: string[]; color?: string }) {
  return (
    <ol style={{ margin: '10px 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
      {steps.map((s, i) => (
        <li key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{
            width: 22, height: 22, borderRadius: '50%', background: `${color}20`,
            border: `1px solid ${color}40`, color, fontSize: 11, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1,
          }}>{i + 1}</div>
          <span style={{ color: TEXT, fontSize: 13, lineHeight: 1.5 }}>{s}</span>
        </li>
      ))}
    </ol>
  )
}

function BulletList({ items, color = MUTED }: { items: string[]; color?: string }) {
  return (
    <ul style={{ margin: '8px 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {items.map((item, i) => (
        <li key={i} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
          <span style={{ color, flexShrink: 0, marginTop: 2 }}>—</span>
          <span style={{ color: TEXT, fontSize: 13, lineHeight: 1.5 }}>{item}</span>
        </li>
      ))}
    </ul>
  )
}

function Table({ headers, rows }: { headers: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} style={{
                padding: '8px 12px', textAlign: 'left', color: MUTED,
                fontWeight: 600, fontSize: 11, textTransform: 'uppercase',
                letterSpacing: 0.8, borderBottom: `1px solid ${BORDER}`,
                background: '#0d0d0d',
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} style={{ borderBottom: `1px solid ${BORDER}` }}>
              {row.map((cell, ci) => (
                <td key={ci} style={{
                  padding: '9px 12px', color: TEXT, verticalAlign: 'top',
                  background: ri % 2 === 0 ? CARD : '#0e0e0e',
                }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Session block — colour is always S1/S2/S3, consistent across all phases
function SessionBlock({ session, label, color, children }: {
  session: string; label: string; color: string; children: React.ReactNode
}) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{
          background: color, borderRadius: 6, padding: '4px 12px',
          fontSize: 11, fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: 1,
        }}>{session}</div>
        <span style={{ color: TEXT, fontSize: 13, fontWeight: 600 }}>{label}</span>
      </div>
      <div style={{
        paddingLeft: 16, borderLeft: `3px solid ${color}40`,
        display: 'flex', flexDirection: 'column', gap: 8,
      }}>
        {children}
      </div>
    </div>
  )
}

// Phase container for warm-up / reactivation
function PhaseContainer({ phase, days, color, children }: {
  phase: string; days: string; color: string; children: React.ReactNode
}) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div style={{ background: color, borderRadius: 6, padding: '4px 14px', fontSize: 12, fontWeight: 700, color: '#fff' }}>
          {phase}
        </div>
        <span style={{ color: MUTED, fontSize: 12 }}>{days}</span>
      </div>
      <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: '16px 20px' }}>
        {children}
      </div>
    </div>
  )
}

function SessionRow({ session, color, tasks }: { session: string; color: string; tasks: string[] }) {
  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
      <div style={{
        background: `${color}20`, border: `1px solid ${color}40`, borderRadius: 5,
        padding: '3px 9px', fontSize: 10, fontWeight: 800, color,
        textTransform: 'uppercase', letterSpacing: 0.8, flexShrink: 0, marginTop: 2,
      }}>{session}</div>
      <BulletList items={tasks} />
    </div>
  )
}

export default function XOperationsPage() {
  const [active, setActive] = useState('adspower')

  return (
    <div style={{ display: 'flex', height: '100vh', background: BG, color: TEXT, fontFamily: 'sans-serif' }}>

      {/* Left nav */}
      <div style={{
        width: 220, flexShrink: 0, borderRight: `1px solid ${BORDER}`,
        display: 'flex', flexDirection: 'column', padding: '20px 0',
        overflowY: 'auto',
      }}>
        <div style={{ padding: '0 20px 16px', borderBottom: `1px solid ${BORDER}`, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20 }}>𝕏</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: TEXT }}>X Operations</div>
              <div style={{ fontSize: 10, color: MUTED }}>Operations Manual</div>
            </div>
          </div>
        </div>

        {/* Session colour legend */}
        <div style={{ padding: '10px 20px 14px', borderBottom: `1px solid ${BORDER}`, marginBottom: 8 }}>
          <div style={{ color: MUTED, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>Session Key</div>
          {[
            { label: 'Session 1 — Content', color: S1 },
            { label: 'Session 2 — Engagement', color: S2 },
            { label: 'Session 3 — Engagement', color: S3 },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
              <div style={{ width: 10, height: 10, borderRadius: 3, background: s.color, flexShrink: 0 }} />
              <span style={{ color: MUTED, fontSize: 10 }}>{s.label}</span>
            </div>
          ))}
        </div>

        {SECTIONS.map(s => (
          <button key={s.id} onClick={() => setActive(s.id)} style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '9px 20px', background: active === s.id ? '#1a1a1a' : 'none',
            border: 'none', cursor: 'pointer', textAlign: 'left', width: '100%',
            borderLeft: active === s.id ? `3px solid ${BLUE}` : '3px solid transparent',
          }}>
            <div style={{
              width: 20, height: 20, borderRadius: 5, flexShrink: 0,
              background: active === s.id ? BLUE : '#222',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 10, fontWeight: 700, color: active === s.id ? '#fff' : MUTED,
            }}>{s.short}</div>
            <span style={{ fontSize: 12, color: active === s.id ? TEXT : MUTED, fontWeight: active === s.id ? 600 : 400 }}>
              {s.label}
            </span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '28px 36px', maxWidth: 820 }}>

        {/* ── Section 1: AdsPower ── */}
        {active === 'adspower' && (
          <div>
            <SectionHeading number="1" title="AdsPower Protocol" color={ORANGE} />
            <Callout color={ORANGE} icon="⚠️">
              <strong>This protocol governs every single session.</strong> Follow it before touching any account, every day, with no exceptions.
            </Callout>
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.7, marginBottom: 20 }}>
              AdsPower is the anti-detect browser used to manage all X accounts simultaneously. Each creator has their own isolated browser profile with its own dedicated proxy. This keeps accounts separate and prevents X from detecting that multiple accounts are being operated from the same device.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <Card>
                <div style={{ color: GREEN, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Opening an Account</div>
                <StepList color={GREEN} steps={[
                  'Open AdsPower',
                  'Find the profile for the account you are about to work on',
                  'Hit Refresh on that profile before opening — every single time, even if you just closed another profile',
                  'Open the profile and begin working on the account',
                  'Complete all tasks for that account in full before moving on',
                ]} />
              </Card>
              <Card>
                <div style={{ color: RED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Closing an Account</div>
                <StepList color={RED} steps={[
                  'Finish all tasks for the current account',
                  'Close the browser profile inside AdsPower completely — do not just minimise it',
                  'Rotate the proxy on that profile if prompted',
                  'Hit Refresh on the next profile before opening it',
                  'Never have two profiles open at the same time',
                ]} />
              </Card>
            </div>

            <Callout color={ORANGE} icon="🔁">
              <strong>The sequence — every session, every day:</strong>
              <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {['Refresh', 'Open', 'Work', 'Close', 'Next'].map((step, i, arr) => (
                  <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ background: ORANGE, color: '#fff', borderRadius: 5, padding: '2px 8px', fontSize: 12, fontWeight: 700 }}>{step}</span>
                    {i < arr.length - 1 && <span style={{ color: MUTED }}>→</span>}
                  </span>
                ))}
              </div>
            </Callout>
          </div>
        )}

        {/* ── Section 2: Golden Rule ── */}
        {active === 'golden-rule' && (
          <div>
            <SectionHeading number="2" title="The Golden Rule" color={RED} />
            <div style={{
              background: `${RED}18`, border: `2px solid ${RED}`,
              borderRadius: 12, padding: '24px 28px', marginBottom: 24,
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🚫</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: RED, marginBottom: 8 }}>
                Never engage with NSFW content on any account. Ever.
              </div>
              <div style={{ color: '#ccc', fontSize: 13 }}>
                This is not a guideline. It is an absolute rule with no exceptions.
              </div>
            </div>

            <Card style={{ marginBottom: 16 }}>
              <div style={{ color: AMBER, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>Why This Matters</div>
              <p style={{ color: TEXT, fontSize: 13, lineHeight: 1.7, margin: 0 }}>
                X tracks everything you interact with. Liking, replying to, retweeting, or even spending time on posts flagged as sensitive will associate your account with that content and trigger your account to be flagged as sensitive too — which destroys your reach and can lock the account permanently.
              </p>
            </Card>

            <Card>
              <div style={{ color: GREEN, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 }}>Rules for Every Interaction</div>
              <BulletList items={[
                'Every interaction — comments, likes, replies, quote tweets, follows — must be on fully SFW content only',
                'SFW means: cosplay posts, gaming posts, anime posts, fandom discussion, general posts',
                'If a post has a sensitive content warning — skip it, no exceptions',
                'If a creator\'s page is primarily NSFW — do not engage with them at all, even if one post looks clean on the surface',
                'When in doubt, skip it and move on',
              ]} />
            </Card>
          </div>
        )}

        {/* ── Section 3: Health Check ── */}
        {active === 'health-check' && (
          <div>
            <SectionHeading number="3" title="Account Health Check" color={GREEN} />
            <Callout color={GREEN} icon="📋">
              Run this first thing every day before any posting or engagement begins.
            </Callout>

            <Card style={{ marginBottom: 16 }}>
              <div style={{ color: GREEN, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Daily Check — For Each Account</div>
              <StepList color={GREEN} steps={[
                'Go to Settings → Privacy & Safety → Your Posts',
                'Check whether the sensitive content toggle is grey and unclickable',
                'If it is clickable and active — the account is healthy, proceed',
                'If it is grey and cannot be clicked — the account has been flagged as sensitive',
                'If flagged: stop all activity on that account immediately and follow the Recovery Protocol below',
              ]} />
            </Card>

            <div style={{ marginTop: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ background: RED, borderRadius: 6, padding: '3px 10px', fontSize: 12, fontWeight: 700, color: '#fff' }}>Recovery Protocol</div>
                <span style={{ color: MUTED, fontSize: 12 }}>Flagged Account</span>
              </div>
              <Callout color={RED} icon="🚨">
                <strong>Flag to Hamish immediately when recovery begins and when it ends.</strong> While an account is in recovery, redistribute effort across the remaining healthy accounts.
              </Callout>
              <Card>
                <StepList color={RED} steps={[
                  'Delete the last 10 posts',
                  'Change the profile picture',
                  'Remove the bio link',
                  'Post nothing for 7 full days',
                  'Scroll the feed for 10 minutes every day during the blackout',
                  'Unfollow anyone posting NSFW content',
                  'After 7 days: 1–2 engagements per day with fully SFW accounts only',
                  'Re-check the sensitive content toggle — if now clickable, begin a gradual return starting at Phase 2 of the warm-up ramp',
                  'Flag account status to Hamish immediately when recovery begins and when it ends',
                ]} />
              </Card>
            </div>
          </div>
        )}

        {/* ── Section 4: Warm-Up ── */}
        {active === 'warmup' && (
          <div>
            <SectionHeading number="4" title="New Account Warm-Up" color={PURPLE} />
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.7, marginBottom: 8 }}>
              Every new account must go through this phased warm-up before moving to the full daily schedule. The three-session structure runs at every phase — only the volumes change.
            </p>

            {/* Session legend inline */}
            <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
              {[{ label: 'Session 1 — Content', color: S1 }, { label: 'Session 2 — Engagement', color: S2 }, { label: 'Session 3 — Engagement', color: S3 }].map(s => (
                <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 6, background: `${s.color}15`, border: `1px solid ${s.color}30`, borderRadius: 6, padding: '4px 10px' }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} />
                  <span style={{ color: s.color, fontSize: 11, fontWeight: 600 }}>{s.label}</span>
                </div>
              ))}
            </div>

            <PhaseContainer phase="Phase 1" days="Days 1–7" color={BLUE}>
              <div style={{ color: MUTED, fontSize: 12, marginBottom: 12 }}>Goal: Make the account look like a real, active person before anything promotional happens.</div>
              <SessionRow session="S1" color={S1} tasks={[
                'No posts. Set up profile fully — profile picture, banner, bio, display name. No bio link yet',
                'Follow 10–20 SFW accounts in the cosplay, anime, and gaming space',
                'Scroll the feed for 10–15 minutes',
              ]} />
              <SessionRow session="S2" color={S2} tasks={[
                '1–2 genuine SFW comments on cosplay or anime posts. Keep them natural. No selling',
                'No like strategy yet',
              ]} />
              <SessionRow session="S3" color={S3} tasks={[
                '1 SFW comment',
                'No like strategy yet',
              ]} />
              <div style={{ background: `${RED}10`, border: `1px solid ${RED}30`, borderRadius: 6, padding: '8px 12px', marginTop: 8 }}>
                <span style={{ color: RED, fontSize: 11, fontWeight: 700 }}>Avoid: </span>
                <span style={{ color: '#ccc', fontSize: 12 }}>Posting anything. Adding a bio link. Engaging with anything NSFW. Following more than 20 accounts total this week.</span>
              </div>
            </PhaseContainer>

            <PhaseContainer phase="Phase 2" days="Days 8–14" color={GREEN}>
              <div style={{ color: MUTED, fontSize: 12, marginBottom: 12 }}>Goal: Introduce the creator's presence naturally as a cosplay account, not a promotional one.</div>
              <SessionRow session="S1" color={S1} tasks={[
                'Schedule 1 post — SFW hook content only. Character reveals, outfit photos, fandom reactions. Nothing suggestive',
                'No bio link yet',
              ]} />
              <SessionRow session="S2" color={S2} tasks={[
                '2–3 SFW comments on other creators\' posts',
                'Like strategy — 5 people (1 like on their reply to a similar creator\'s post, 1 like on their most recent tweet) = 10 likes',
              ]} />
              <SessionRow session="S3" color={S3} tasks={[
                '2 SFW comments',
                'No like strategy',
              ]} />
              <div style={{ background: `${RED}10`, border: `1px solid ${RED}30`, borderRadius: 6, padding: '8px 12px', marginTop: 8 }}>
                <span style={{ color: RED, fontSize: 11, fontWeight: 700 }}>Avoid: </span>
                <span style={{ color: '#ccc', fontSize: 12 }}>More than 1 post per day. NSFW engagement. Adding the bio link. Quote tweeting or any promotional push.</span>
              </div>
            </PhaseContainer>

            <PhaseContainer phase="Phase 3" days="Days 15–21" color={AMBER}>
              <div style={{ color: MUTED, fontSize: 12, marginBottom: 12 }}>Goal: Move toward the full daily schedule. Introduce the bio link.</div>
              <SessionRow session="S1" color={S1} tasks={[
                'Schedule 2 posts — 1 hook image or video, 1 text tweet (character poll, hot take, or in-character line)',
                'Add the landing page link to the bio this week. Never a direct OF link — always the landing page',
              ]} />
              <SessionRow session="S2" color={S2} tasks={[
                '3–4 SFW comments on other creators\' posts',
                'Like strategy — 7–8 people = 14–16 likes',
              ]} />
              <SessionRow session="S3" color={S3} tasks={[
                '3–4 SFW comments',
                'Like strategy — 3 people = 6 likes',
              ]} />
              <div style={{ background: `${RED}10`, border: `1px solid ${RED}30`, borderRadius: 6, padding: '8px 12px', marginTop: 8 }}>
                <span style={{ color: RED, fontSize: 11, fontWeight: 700 }}>Avoid: </span>
                <span style={{ color: '#ccc', fontSize: 12 }}>Jumping to 3 posts before Phase 4. Any NSFW engagement.</span>
              </div>
            </PhaseContainer>

            <PhaseContainer phase="Phase 4" days="Day 22+" color={ORANGE}>
              <div style={{ color: MUTED, fontSize: 12, marginBottom: 12 }}>Goal: Fully operational at maximum daily output. Same as the full daily SOP.</div>
              <SessionRow session="S1" color={S1} tasks={[
                '3 posts — hook image/video, conversion image/video, text tweet (rotating format)',
              ]} />
              <SessionRow session="S2" color={S2} tasks={[
                '5 SFW comments on other creators\' posts',
                'Like strategy — 10 people = 20 likes',
              ]} />
              <SessionRow session="S3" color={S3} tasks={[
                '5 SFW comments',
                'Like strategy — 10 people = 20 likes',
              ]} />
            </PhaseContainer>
          </div>
        )}

        {/* ── Section 5: Reactivation ── */}
        {active === 'reactivation' && (
          <div>
            <SectionHeading number="5" title="Established Account Reactivation" color={AMBER} />
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.7, marginBottom: 20 }}>
              For accounts that already exist — a creator's existing account or a backup account handed over. Same three-session structure, compressed ramp.
            </p>

            <Card style={{ marginBottom: 20 }}>
              <div style={{ color: AMBER, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Step 1 — Audit the Account on Day 1</div>
              <BulletList items={[
                'Run the health check — if flagged, go to Recovery Protocol (Section 3)',
                'Scroll last 50 posts — delete any NSFW posts or posts with direct OF links',
                'Unfollow any primarily NSFW accounts',
                'Update profile picture, banner, bio with landing page link',
              ]} />
            </Card>

            <div style={{ color: TEXT, fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Step 2 — Reactivation Ramp</div>

            <PhaseContainer phase="Days 1–2" days="Reactivation start" color={BLUE}>
              <SessionRow session="S1" color={S1} tasks={[
                'Schedule 1 post (SFW only)',
                'Complete the Day 1 audit and clean (delete NSFW, update profile)',
              ]} />
              <SessionRow session="S2" color={S2} tasks={[
                '2–3 SFW comments',
                'Like strategy — 5 people = 10 likes',
              ]} />
              <SessionRow session="S3" color={S3} tasks={[
                '2 SFW comments',
                'No like strategy',
              ]} />
            </PhaseContainer>

            <PhaseContainer phase="Days 3–4" days="Ramping up" color={AMBER}>
              <SessionRow session="S1" color={S1} tasks={['Schedule 2 posts']} />
              <SessionRow session="S2" color={S2} tasks={[
                '4–5 SFW comments',
                'Like strategy — 8 people = 16 likes',
              ]} />
              <SessionRow session="S3" color={S3} tasks={[
                '3–4 SFW comments',
                'Like strategy — 4 people = 8 likes',
              ]} />
            </PhaseContainer>

            <PhaseContainer phase="Days 5–7" days="Full schedule" color={GREEN}>
              <div style={{ color: MUTED, fontSize: 12, marginBottom: 10 }}>Full schedule as per the Daily SOP. No further ramp-up needed from Day 7.</div>
              <SessionRow session="S1" color={S1} tasks={['3 posts — hook, conversion, text tweet']} />
              <SessionRow session="S2" color={S2} tasks={['5 SFW comments', 'Like strategy — 10 people = 20 likes']} />
              <SessionRow session="S3" color={S3} tasks={['5 SFW comments', 'Like strategy — 10 people = 20 likes']} />
            </PhaseContainer>

            <Callout color={AMBER} icon="💡">
              If the account was recently active and healthy, compress the ramp to 3–4 days instead of 7.
            </Callout>
          </div>
        )}

        {/* ── Section 6: Daily SOP ── */}
        {active === 'daily-sop' && (
          <div>
            <SectionHeading number="6" title="Daily SOP" color={BLUE} />

            <Callout color={BLUE} icon="📋">
              Three sessions per day, every day, across all 5 accounts. The session structure never changes — only the volumes change during warm-up.
            </Callout>

            {/* Pre-start */}
            <Card style={{ marginBottom: 20 }}>
              <div style={{ color: MUTED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>Pre-Start — Before Any Session</div>
              <div style={{ color: TEXT, fontSize: 13, lineHeight: 1.6 }}>
                Run the health check on all 5 accounts. Follow AdsPower protocol — Refresh → Open → Work → Close → Next — for every account, every session.
              </div>
            </Card>

            {/* Session 1 */}
            <SessionBlock session="Session 1" label="Morning — Content Scheduling" color={S1}>
              <Card>
                <div style={{ color: S1, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>All 5 accounts — Schedule all 3 posts</div>
                <BulletList items={[
                  'Post 1 — Image or video hook. Use the creator\'s best SFW content. Caption must stop the scroll: reaction bait, humour, in-character line, or curiosity gap',
                  'Post 2 — Image or video conversion. Soft CTA: "the full set is in the link", "link in bio for the rest", "you know where to find me". Never a direct OF link in the tweet text',
                  'Post 3 — Text tweet using a rotating format: character poll, hot take, this or that, in-character line, or fandom reaction',
                  'Posts can go out in any order but must be spaced throughout the day',
                ]} />
                <Callout color={S1} icon="✍️">
                  <strong>Captions are written first, content chosen second. This is non-negotiable.</strong> Do not grab a good image and slap a generic caption on it.
                </Callout>
              </Card>
            </SessionBlock>

            {/* Session 2 */}
            <SessionBlock session="Session 2" label="Midday — First Engagement Block" color={S2}>
              <Card>
                <div style={{ color: S2, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Timed to when first posts go live — All 5 accounts</div>
                <BulletList items={[
                  '5 SFW comments per account on other creators\' posts — genuine, in-character, something that reads as a person. A reaction, a funny line, agreement. Only SFW posts. Prioritise posts gaining traction right now',
                  'Like strategy — 10 people per account: find a post from a similar cosplay creator within the last 5 hours, go to the comment section, scan for male users (by profile picture or username), skip female-presenting accounts',
                  'For each male user: like their reply on that post, then open their profile and like their most recent tweet. If no tweets, skip',
                  '10 people × 2 likes = 20 likes per account',
                ]} />
                <Callout color={S2} icon="💡">
                  Male fans with smaller accounts receive a like notification from an attractive female creator and will almost always visit the profile and frequently follow. This is one of the highest-converting low-effort tactics in the entire strategy.
                </Callout>
              </Card>
            </SessionBlock>

            {/* Session 3 */}
            <SessionBlock session="Session 3" label="Afternoon / Evening — Second Engagement Block" color={S3}>
              <Card style={{ marginBottom: 10 }}>
                <div style={{ color: S3, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Timed to when later posts go live — All 5 accounts</div>
                <BulletList items={[
                  '5 more SFW comments per account — same rules as Session 2',
                  'Like strategy — another 10 people per account = 20 more likes per account',
                  'Competitor follower poaching: go to the reply sections of the top 3–5 competitor accounts, find users who engaged in the last 24–48 hours, follow and like one of their recent posts. Max 20–30 new follows per account per day',
                  'Pre-schedule tomorrow\'s Session 1 content where possible — keeps the morning block lighter',
                ]} />
              </Card>
              <Callout color={RED} icon="🚩">
                <strong>Flag to Hamish:</strong> Any account showing health issues. Any post significantly overperforming (10x normal engagement). Any issue with AdsPower, proxies, or account access.
              </Callout>
            </SessionBlock>

            {/* Daily totals */}
            <Card style={{ background: '#0d0d0d', border: `1px solid ${BORDER}` }}>
              <div style={{ color: TEXT, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Daily Totals — Per Account at Full Schedule</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                {[
                  { label: 'Posts', value: '3', color: S1 },
                  { label: 'Comments', value: '10', color: S2 },
                  { label: 'People liked', value: '20', color: S3 },
                  { label: 'Likes placed', value: '40', color: AMBER },
                ].map(item => (
                  <div key={item.label} style={{ textAlign: 'center', background: `${item.color}10`, border: `1px solid ${item.color}30`, borderRadius: 8, padding: '12px 8px' }}>
                    <div style={{ fontSize: 24, fontWeight: 800, color: item.color }}>{item.value}</div>
                    <div style={{ fontSize: 10, color: MUTED, marginTop: 2 }}>{item.label}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* ── Section 7: Caption Rules ── */}
        {active === 'caption-rules' && (
          <div>
            <SectionHeading number="7" title="Caption & Content Rules" color={PURPLE} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { icon: '🔗', rule: 'Never post the OF link directly in a tweet', detail: 'Always route via the bio landing page. Direct links get suppressed by the algorithm and can flag the account.' },
                { icon: '✍️', rule: 'Captions come first', detail: 'Write the caption, then find the content that pairs with it. Do not grab a good image and slap a generic caption on it.' },
                { icon: '🎭', rule: 'Match the creator\'s voice on each account', detail: 'Each account has a different personality. Re-read their last 20 posts before writing if unsure of the voice.' },
                { icon: '⏱️', rule: 'Give enough time to write creative captions', detail: 'This is not a quick task and it is one of the most important parts of the job.' },
                { icon: '⭐', rule: 'X Premium should be active on all accounts', detail: 'Use it to reply early to viral posts in the niche — Premium boosts reply visibility so more people see the creator\'s account in the thread.' },
                { icon: '🛡️', rule: 'All content posted must be SFW', detail: 'The conversion comes through the bio link, not the post itself.' },
              ].map((item, i) => (
                <Card key={i}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 20, flexShrink: 0 }}>{item.icon}</span>
                    <div>
                      <div style={{ color: TEXT, fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{item.rule}</div>
                      <div style={{ color: MUTED, fontSize: 12, lineHeight: 1.5 }}>{item.detail}</div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* ── Section 8: Weekly Review ── */}
        {active === 'weekly-review' && (
          <div>
            <SectionHeading number="8" title="Weekly Review" color={GREEN} />
            <Callout color={GREEN} icon="📊">
              Every week, before anything else, review what happened last week. The goal is to find what worked, understand why, and double down on it. This is how the accounts compound over time.
            </Callout>

            <Card style={{ marginBottom: 14 }}>
              <div style={{ color: GREEN, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Content Review — Every Account</div>
              <BulletList items={[
                'Pull the last 7 days of posts for each account and rank them by engagement — impressions, replies, profile visits, follows gained',
                'Identify the top 2–3 performing posts per account. What format? What caption style? What subject? What time did it go live?',
                'Identify any posts that completely underperformed relative to the average. What was different about those?',
                'Look for patterns across accounts — if the same format or caption style is winning on multiple accounts, that is a signal. Prioritise it this week',
                'Double down on what worked. This week\'s Session 1 content planning should lean heavily into the winning formats from last week',
              ]} />
            </Card>

            <Card style={{ marginBottom: 14 }}>
              <div style={{ color: BLUE, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Trend Monitoring — Niche Awareness</div>
              <BulletList items={[
                'Check what is currently gaining traction in the cosplay, anime, and gaming space — new character announcements, game releases, seasonal events, viral moments',
                'If a trend is building, there is a window of 24–48 hours where posting relevant content can generate outsized reach. After that, the moment passes',
                'Look at what competitor accounts are posting that is getting traction. Not to copy — to understand what the audience is responding to right now',
                'Flag to Hamish any trend or moment that could be turned into content across multiple accounts at once',
              ]} />
            </Card>

            <Card style={{ marginBottom: 14 }}>
              <div style={{ color: AMBER, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Account Health & Growth Check</div>
              <BulletList items={[
                'Review follower growth rate per account for the past 7 days. Flag any account that is flat or declining to Hamish',
                'Check all landing pages are working and routing correctly',
                'Refresh pinned posts on any account where the current pin is over 3 weeks old',
                'Check all bio links are pointing to the correct landing page',
              ]} />
            </Card>

            <Callout color={PURPLE} icon="📝">
              <strong>Report to Hamish weekly:</strong> Top-performing post per account, follower growth per account, any accounts underperforming or showing health issues, and any trends or opportunities spotted in the niche.
            </Callout>
          </div>
        )}

        {/* ── Section 9: Quick Reference ── */}
        {active === 'quick-ref' && (
          <div>
            <SectionHeading number="9" title="Quick Reference" color={MUTED} />

            <div style={{ marginBottom: 24 }}>
              <div style={{ color: TEXT, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Ramp-Up Summary by Phase & Session</div>
              <Table
                headers={['Phase', 'Type', 'Timeline', 'S1 — Content', 'S2 — Engagement', 'S3 — Engagement', 'Bio Link']}
                rows={[
                  [
                    <span key="p1" style={{ color: BLUE, fontWeight: 600 }}>Phase 1</span>,
                    'New', 'Days 1–7',
                    <span key="s1p1" style={{ color: S1 }}>0 posts. Profile setup, 10 min feed scroll</span>,
                    <span key="s2p1" style={{ color: S2 }}>1–2 comments. No likes</span>,
                    <span key="s3p1" style={{ color: S3 }}>1 comment. No likes</span>,
                    <span key="bl1" style={{ color: RED }}>No</span>,
                  ],
                  [
                    <span key="p2" style={{ color: GREEN, fontWeight: 600 }}>Phase 2</span>,
                    'New', 'Days 8–14',
                    <span key="s1p2" style={{ color: S1 }}>1 post (hook only)</span>,
                    <span key="s2p2" style={{ color: S2 }}>2–3 comments. 5 people / 10 likes</span>,
                    <span key="s3p2" style={{ color: S3 }}>2 comments. No likes</span>,
                    <span key="bl2" style={{ color: RED }}>No</span>,
                  ],
                  [
                    <span key="p3" style={{ color: AMBER, fontWeight: 600 }}>Phase 3</span>,
                    'New', 'Days 15–21',
                    <span key="s1p3" style={{ color: S1 }}>2 posts (hook + text tweet). Add bio link</span>,
                    <span key="s2p3" style={{ color: S2 }}>3–4 comments. 7–8 people / 14–16 likes</span>,
                    <span key="s3p3" style={{ color: S3 }}>3–4 comments. 3 people / 6 likes</span>,
                    <span key="bl3" style={{ color: GREEN }}>Yes</span>,
                  ],
                  [
                    <span key="p4" style={{ color: ORANGE, fontWeight: 600 }}>Phase 4</span>,
                    'New', 'Day 22+',
                    <span key="s1p4" style={{ color: S1 }}>3 posts</span>,
                    <span key="s2p4" style={{ color: S2 }}>5 comments. 10 people / 20 likes</span>,
                    <span key="s3p4" style={{ color: S3 }}>5 comments. 10 people / 20 likes</span>,
                    <span key="bl4" style={{ color: GREEN }}>Yes</span>,
                  ],
                  [
                    <span key="r12" style={{ color: BLUE, fontWeight: 600 }}>Reactivation</span>,
                    'Established', 'Days 1–2',
                    <span key="s1r1" style={{ color: S1 }}>1 post. Day 1: audit + clean account</span>,
                    <span key="s2r1" style={{ color: S2 }}>2–3 comments. 5 people / 10 likes</span>,
                    <span key="s3r1" style={{ color: S3 }}>2 comments. No likes</span>,
                    <span key="blr1" style={{ color: GREEN }}>Yes</span>,
                  ],
                  [
                    <span key="r34" style={{ color: AMBER, fontWeight: 600 }}>Reactivation</span>,
                    'Established', 'Days 3–4',
                    <span key="s1r2" style={{ color: S1 }}>2 posts</span>,
                    <span key="s2r2" style={{ color: S2 }}>4–5 comments. 8 people / 16 likes</span>,
                    <span key="s3r2" style={{ color: S3 }}>3–4 comments. 4 people / 8 likes</span>,
                    <span key="blr2" style={{ color: GREEN }}>Yes</span>,
                  ],
                  [
                    <span key="full" style={{ color: GREEN, fontWeight: 600 }}>Full Schedule</span>,
                    'Any', 'Day 7+ / Phase 4',
                    <span key="s1f" style={{ color: S1 }}>3 posts</span>,
                    <span key="s2f" style={{ color: S2 }}>5 comments. 10 people / 20 likes</span>,
                    <span key="s3f" style={{ color: S3 }}>5 comments. 10 people / 20 likes</span>,
                    <span key="blf" style={{ color: GREEN }}>Yes</span>,
                  ],
                ]}
              />
            </div>

            <div>
              <div style={{ color: TEXT, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Daily Task Count at Full Schedule — All 5 Accounts</div>
              <Table
                headers={['Task', 'Session', 'Per Account', 'Total (5 Accounts)']}
                rows={[
                  ['Posts scheduled', <span key="s1a" style={{ color: S1, fontWeight: 600 }}>S1</span>, '3', '15'],
                  ['Comments (first block)', <span key="s2a" style={{ color: S2, fontWeight: 600 }}>S2</span>, '5', '25'],
                  ['Like strategy — people (first block)', <span key="s2b" style={{ color: S2, fontWeight: 600 }}>S2</span>, '10', '50'],
                  ['Likes placed (first block)', <span key="s2c" style={{ color: S2, fontWeight: 600 }}>S2</span>, '20', '100'],
                  ['Comments (second block)', <span key="s3a" style={{ color: S3, fontWeight: 600 }}>S3</span>, '5', '25'],
                  ['Like strategy — people (second block)', <span key="s3b" style={{ color: S3, fontWeight: 600 }}>S3</span>, '10', '50'],
                  ['Likes placed (second block)', <span key="s3c" style={{ color: S3, fontWeight: 600 }}>S3</span>, '20', '100'],
                  ['Comments total', '—', '10', '50'],
                  ['People liked total', '—', '20', '100'],
                  ['Likes placed total', '—', '40', '200'],
                ]}
              />
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
