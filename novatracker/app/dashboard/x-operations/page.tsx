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

type Section = {
  id: string
  label: string
  short: string
}

const SECTIONS: Section[] = [
  { id: 'adspower',      label: 'AdsPower Protocol',              short: '1' },
  { id: 'golden-rule',   label: 'The Golden Rule',                short: '2' },
  { id: 'health-check',  label: 'Account Health Check',           short: '3' },
  { id: 'warmup',        label: 'New Account Warm-Up',            short: '4' },
  { id: 'reactivation',  label: 'Established Account Reactivation', short: '5' },
  { id: 'daily-sop',     label: 'Daily SOP',                      short: '6' },
  { id: 'caption-rules', label: 'Caption & Content Rules',        short: '7' },
  { id: 'weekly',        label: 'Weekly Rhythm',                  short: '8' },
  { id: 'quick-ref',     label: 'Quick Reference',                short: '9' },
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

function PhaseCard({ phase, days, goal, dos, avoid, color }: {
  phase: string; days: string; goal: string; dos: string[]; avoid: string; color: string
}) {
  return (
    <Card style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div style={{
          background: color, borderRadius: 6, padding: '3px 10px',
          fontSize: 12, fontWeight: 700, color: '#fff',
        }}>{phase}</div>
        <span style={{ color: MUTED, fontSize: 12 }}>{days}</span>
      </div>
      <div style={{ marginBottom: 10 }}>
        <div style={{ color: MUTED, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 4 }}>Goal</div>
        <div style={{ color: TEXT, fontSize: 13 }}>{goal}</div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <div style={{ color: GREEN, fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>Do</div>
        <BulletList items={dos} color={GREEN} />
      </div>
      <div style={{ background: `${RED}10`, border: `1px solid ${RED}30`, borderRadius: 6, padding: '8px 12px' }}>
        <span style={{ color: RED, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8 }}>Avoid: </span>
        <span style={{ color: '#ccc', fontSize: 12 }}>{avoid}</span>
      </div>
    </Card>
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

function TimeBlock({ time, title, color, children }: { time: string; title: string; color: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{
          background: `${color}20`, border: `1px solid ${color}40`,
          borderRadius: 6, padding: '3px 10px', fontSize: 11, fontWeight: 700, color,
        }}>{time}</div>
        <span style={{ color: TEXT, fontSize: 13, fontWeight: 600 }}>{title}</span>
      </div>
      <div style={{ paddingLeft: 16, borderLeft: `2px solid ${color}30` }}>
        {children}
      </div>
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
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.7, marginBottom: 20 }}>
              Every new account must go through this phased warm-up before moving to the full daily schedule. Do not skip phases or compress the timeline.
            </p>

            <PhaseCard
              phase="Phase 1" days="Days 1–7" color={BLUE}
              goal="Make the account look like a real, active person before anything promotional happens."
              dos={[
                'Complete the profile fully — profile picture, banner, bio, display name. No bio link yet',
                'Follow 10–20 accounts in the cosplay, anime, and gaming space. SFW only',
                'Scroll the feed for 10–15 minutes per day',
                'Leave 2–3 genuine comments per day on SFW cosplay or anime posts. Keep them natural. No selling',
                'Do not post any content',
                'Do not add any bio link',
                'Do not follow more than 20 accounts total this week',
              ]}
              avoid="Posting anything. Adding a bio link. Engaging with anything NSFW. Following large numbers of accounts."
            />

            <PhaseCard
              phase="Phase 2" days="Days 8–14" color={GREEN}
              goal="Introduce the creator's presence naturally as a cosplay account, not a promotional one."
              dos={[
                'Post 1 time per day — SFW cosplay content only. Character reveals, outfit photos, fandom reactions. Nothing suggestive',
                'Leave 4–5 comments per day on SFW posts',
                'Like strategy at reduced volume — 5 people per day: 1 like on their reply to a similar creator\'s post, 1 like on their most recent tweet. 10 likes total. SFW only',
                'Follow up to 10 new accounts per day',
              ]}
              avoid="Posting more than once per day. NSFW engagement. Adding the bio link. Quote tweeting or any promotional push."
            />

            <PhaseCard
              phase="Phase 3" days="Days 15–21" color={AMBER}
              goal="Move toward the full daily schedule. Introduce the bio link."
              dos={[
                'Post 2 times per day — 1 image or video, 1 text post',
                'Add the landing page link to the bio. Never a direct OF link — always the landing page',
                'Leave 7–8 comments per day on SFW posts only',
                'Like strategy increases to 10 people per day — 20 likes total',
                'Follow up to 20 new accounts per day',
                'Begin scheduling posts in advance',
              ]}
              avoid="Jumping to 3 posts per day before Phase 4. Any NSFW engagement."
            />

            <PhaseCard
              phase="Phase 4" days="Day 22+" color={ORANGE}
              goal="Fully operational at maximum daily output."
              dos={[
                '3 posts per day — 2 image or video, 1 text',
                '10 comments per day on SFW posts only',
                'Like strategy — 20 people per day, 40 likes total',
                '20–30 new follows per day from competitor fanbases',
                'Soft conversion language in evening posts — "link in bio for more", "you know where to find me"',
                'Schedule content in advance using Buffer or native scheduler',
              ]}
              avoid="NSFW engagement. Posting direct OF links in tweet text."
            />
          </div>
        )}

        {/* ── Section 5: Reactivation ── */}
        {active === 'reactivation' && (
          <div>
            <SectionHeading number="5" title="Established Account Reactivation" color={AMBER} />
            <p style={{ color: MUTED, fontSize: 13, lineHeight: 1.7, marginBottom: 20 }}>
              For accounts that already exist — a creator's existing account or a backup account handed over.
            </p>

            <Card style={{ marginBottom: 16 }}>
              <div style={{ color: AMBER, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Step 1 — Audit the Account on Day 1</div>
              <BulletList items={[
                'Run the health check — if flagged, go to Recovery Protocol (Section 3)',
                'Scroll last 50 posts — delete any NSFW posts or posts with direct OF links',
                'Unfollow any primarily NSFW accounts',
                'Update profile picture, banner, bio with landing page link',
              ]} />
            </Card>

            <div style={{ marginBottom: 16 }}>
              <div style={{ color: AMBER, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 }}>Step 2 — Reactivation Ramp</div>
              <Table
                headers={['Period', 'Posts/Day', 'Comments', 'Like Strategy', 'Max Follows']}
                rows={[
                  ['Days 1–2', '1 (SFW only)', '3–4', '5 people / 10 likes', '10'],
                  ['Days 3–4', '2', '5–7', '10 people / 20 likes', '15'],
                  ['Days 5–7', '3 (full schedule)', '10', '20 people / 40 likes', '20–30'],
                ]}
              />
              <Callout color={AMBER} icon="💡">
                If the account was recently active and healthy, compress the ramp to 3–4 days instead of 7.
              </Callout>
            </div>

            <Card>
              <div style={{ color: GREEN, fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Step 3 — From Day 7</div>
              <div style={{ color: TEXT, fontSize: 13 }}>The account moves to the standard daily SOP with no further ramp-up needed.</div>
            </Card>
          </div>
        )}

        {/* ── Section 6: Daily SOP ── */}
        {active === 'daily-sop' && (
          <div>
            <SectionHeading number="6" title="Daily SOP" color={BLUE} />
            <Callout color={BLUE} icon="📋">
              This is the core operating procedure for every healthy, fully operational account — across all 5 accounts.
            </Callout>

            <TimeBlock time="Pre-Start" title="Health Check & AdsPower Setup" color={PURPLE}>
              <div style={{ color: TEXT, fontSize: 13, lineHeight: 1.6 }}>
                Before any posting or engagement, run the health check on all 5 accounts. Follow AdsPower protocol — Refresh → Open → Work → Close → Next — for every account.
              </div>
            </TimeBlock>

            <TimeBlock time="09:00–11:00" title="Morning Block — Accounts 1–3" color={BLUE}>
              <Card style={{ marginBottom: 10 }}>
                <div style={{ color: BLUE, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Post 1 — Image or Video (Hook Content)</div>
                <BulletList items={[
                  'Use the creator\'s highest quality SFW content',
                  'Caption must stop the scroll — reaction bait, humour, in-character line, or curiosity gap',
                  'No OF link in the post text — keep it implicit',
                  'Schedule this for the morning slot',
                ]} />
              </Card>
              <Card>
                <div style={{ color: BLUE, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Engagement Block — 10 mins per account</div>
                <BulletList items={[
                  'Find 5–10 active creators in the same cosplay sub-niche',
                  'Leave genuine, in-character comments on their recent posts — not "love this", something that reads as a person. A reaction, a funny line, agreement',
                  'Only engage with posts that are fully SFW',
                  'Prioritise posts that are gaining traction right now',
                ]} />
              </Card>
            </TimeBlock>

            <TimeBlock time="12:00–13:30" title="Midday Block — Accounts 4–5 & Quote Posts" color={GREEN}>
              <Card style={{ marginBottom: 10 }}>
                <div style={{ color: GREEN, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Post 2 — Text Post (Engagement Bait)</div>
                <BulletList items={[
                  'One of: a question, a poll, a hot take, a "which character should I cosplay next" with options, a reaction to something trending in anime or gaming',
                  'Personality-driven, in the creator\'s voice',
                  'Goal is replies and quote tweets',
                ]} />
              </Card>
              <Card>
                <div style={{ color: GREEN, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Quote Post Opportunity — All 5 Accounts</div>
                <BulletList items={[
                  'Check what is trending or going viral in anime, gaming, or cosplay right now',
                  'If a post is gaining serious traction and is relevant — quote tweet it using the creator\'s own image or video with a caption that ties the two together naturally',
                  'Must feel like a genuine reaction. Must be fully SFW',
                  'If it does not fit naturally, skip it and wait for a better one',
                ]} />
              </Card>
            </TimeBlock>

            <TimeBlock time="15:00–16:30" title="Afternoon Block" color={AMBER}>
              <Card style={{ marginBottom: 10 }}>
                <div style={{ color: AMBER, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Post 3 — Image or Video (Conversion Post)</div>
                <BulletList items={[
                  'Soft conversion content',
                  'Caption examples: "the full set is in the link", "if you\'ve been on my page you already know", "link in bio for the rest"',
                  'Never a direct OF link in the tweet text',
                ]} />
              </Card>
              <Card>
                <div style={{ color: AMBER, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Like Strategy — All 5 Accounts</div>
                <BulletList items={[
                  'Find a post from a similar cosplay creator posted within the last 5 hours',
                  'Go to the comment section. Scan for male users — determined by profile picture or username. Skip any account that reads as female',
                  'For each male user: like their reply on that post, then open their profile and like their most recent tweet. If they have no tweets, skip and move on',
                  'Repeat with 20 people per account — 40 likes total. Takes roughly 15–20 minutes per account',
                ]} />
                <Callout color={AMBER} icon="💡">
                  This tactic works because male fans with smaller accounts receive a like notification from an attractive female creator and will almost always visit the profile and frequently follow. It is one of the highest-converting low-effort tactics in the entire strategy.
                </Callout>
              </Card>
            </TimeBlock>

            <TimeBlock time="16:30–17:00" title="End of Day" color={ORANGE}>
              <Card style={{ marginBottom: 10 }}>
                <div style={{ color: ORANGE, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Competitor Follower Poaching — All 5 Accounts</div>
                <BulletList items={[
                  'Go to the reply sections of the top 3–5 competitor accounts',
                  'Find users who have engaged in the last 24–48 hours',
                  'Follow them and like one of their recent posts',
                  'Do not follow more than 20–30 new accounts per day per account',
                ]} />
              </Card>
              <Card style={{ marginBottom: 10 }}>
                <div style={{ color: ORANGE, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 }}>Schedule Tomorrow's Content</div>
                <div style={{ color: TEXT, fontSize: 13 }}>Pre-schedule at least Posts 1 and 2 for each account. This keeps the morning block lighter and ensures no gaps in posting.</div>
              </Card>
              <Callout color={RED} icon="🚩">
                <strong>Flag to Hamish:</strong> Any account showing health issues. Any post significantly overperforming (10x normal engagement). Any issue with AdsPower, proxies, or account access.
              </Callout>
            </TimeBlock>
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

        {/* ── Section 8: Weekly Rhythm ── */}
        {active === 'weekly' && (
          <div>
            <SectionHeading number="8" title="Weekly Rhythm" color={GREEN} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { day: 'Monday', color: BLUE, task: 'Review last week\'s top-performing posts per account. Identify what drove the most profile visits and follows. Double down on that format this week.' },
                { day: 'Wednesday', color: PURPLE, task: 'Refresh pinned posts on any account where the current pin is over 3 weeks old.' },
                { day: 'Friday', color: GREEN, task: 'Check all landing pages are working and converting. Review follower growth rate per account and report to Hamish.' },
                { day: 'Ongoing', color: AMBER, task: 'Watch anime and gaming trending topics daily. When a major release or character announcement drops — post character-relevant content within the first few hours. This window closes fast.' },
              ].map(item => (
                <Card key={item.day} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                  <div style={{
                    background: `${item.color}20`, border: `1px solid ${item.color}40`,
                    borderRadius: 8, padding: '6px 14px', fontSize: 12, fontWeight: 700,
                    color: item.color, flexShrink: 0, minWidth: 90, textAlign: 'center',
                  }}>{item.day}</div>
                  <div style={{ color: TEXT, fontSize: 13, lineHeight: 1.6 }}>{item.task}</div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* ── Section 9: Quick Reference ── */}
        {active === 'quick-ref' && (
          <div>
            <SectionHeading number="9" title="Quick Reference" color={MUTED} />

            <div style={{ marginBottom: 24 }}>
              <div style={{ color: TEXT, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Warm-Up Ramp Summary</div>
              <Table
                headers={['Phase', 'Account Type', 'Timeline', 'Posts/Day', 'Comments/Day', 'Like Strategy', 'Follows/Day', 'Bio Link']}
                rows={[
                  ['Phase 1', 'New', 'Days 1–7', '0', '2–3', 'None', '10–20 total', <span key="no1" style={{ color: RED }}>No</span>],
                  ['Phase 2', 'New', 'Days 8–14', '1', '4–5', '5 people / 10 likes', '10', <span key="no2" style={{ color: RED }}>No</span>],
                  ['Phase 3', 'New', 'Days 15–21', '2', '7–8', '10 people / 20 likes', '20', <span key="yes1" style={{ color: GREEN }}>Yes</span>],
                  ['Phase 4', 'New', 'Day 22+', '3', '10', '20 people / 40 likes', '20–30', <span key="yes2" style={{ color: GREEN }}>Yes</span>],
                  ['Reactivation', 'Established', 'Days 1–3', '1–2', '3–7', '5–10 people', '10–15', <span key="yes3" style={{ color: GREEN }}>Yes</span>],
                  ['Full Schedule', 'Established', 'Day 7+', '3', '10', '20 people / 40 likes', '20–30', <span key="yes4" style={{ color: GREEN }}>Yes</span>],
                ]}
              />
            </div>

            <div>
              <div style={{ color: TEXT, fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Daily Task Count at Full Schedule — All 5 Accounts</div>
              <Table
                headers={['Task', 'Per Account', 'Total (5 Accounts)']}
                rows={[
                  ['Image/video posts', '2', '10'],
                  ['Text posts', '1', '5'],
                  ['Comments on other accounts', '10', '50'],
                  ['Like strategy (people)', '20', '100'],
                  ['Like strategy (likes placed)', '40', '200'],
                  ['New follows', '20–30', '100–150'],
                  ['Health checks', '1', '5'],
                ]}
              />
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
