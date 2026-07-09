'use client'

import { useEffect, useRef, useState } from 'react'

const BG     = '#0a0a0a'
const CARD   = '#111111'
const CARD2  = '#161616'
const BORDER = '#1e1e1e'
const MUTED  = '#555'

// ── Facebook group lists ──────────────────────────────────────────────────────
const DAYS: Record<1|2|3, string[]> = {
  1: [
    'OF Chatter & VA Philippines',
    'OnlyFans Chatter Resources and Hiring',
    'Chatter Philippines',
    'Non Voice Chat / Email Call Center Job Hiring',
    'HIRING OnlyFans Chatters',
    'CEBU URGENT JOB HIRING 2026',
    'WORK FROM HOME & OFFICE BASED, NON-VOICE, VOICE CSR',
    'Non Voice Chat / Email Call Center Job Hiring (2)',
    'Cebu URGENT Job Hiring 2025-2027',
    'CEBU JOBS HIRING PH',
    'Philippines Virtual Assistant Group (Job Hiring)',
    'PH Online Chatters Hiring Group',
    'Cebu City Call Center/BPO Job Hiring',
    'Hiring VA WFH',
    'OF Chatters Hiring',
    'OnlyFans Chatters Hiring Philippines',
    'Virtual Assistant Remote Jobs - OnlyFans Chatter Worldwide',
  ],
  2: [
    'PH OnlyFansChatter Hiring!',
    'HIRING OF Chatters PH',
    'OF CHATTERS HIRING!',
    'Filipino Virtual Assistant (VA) Jobs & Resources',
    'Hiring Filipino Virtual Assistant - VA PH Jobs',
    'Hiring Virtual Assistant - Direct Client',
    'Philippines OnlyFans Chatters and VAs 2025',
    'JOB HIRING! PHILIPPINES',
    'HIRING PHILIPPINES',
    'Philippines Virtual Assistants - Job Hiring',
    'Jobs Hiring Now PH',
    'Cebu JOB HIRING 2026',
    'JOB HIRING PHILIPPINES',
    'OnlyFans VAs & Chatters from Philippines',
    'Only Fans Philippines Chatter, Team Managers, QA, Marketing',
    'CEBU CITY URGENT JOB HIRING 2026-2027',
    'OnlyFans Philippines hiring',
  ],
  3: [
    'Hiring Work From Home, VA, Online Work PH',
    'Only Fans Chatters and Managers PH',
    'ONLYFANS CHATTER PH $4+ PER HOUR NO LOW BALLERS',
    'Chatters',
    'Chatters ♥',
    'CHAT SUPPORT/NON-VOICE',
    'Onlyfans Chatters / Remote Jobs / VA',
    'OnlyFans Chatters PH',
    'OnlyFans Chatters Hire/Learn/Apply',
    'Global Chatters',
    'THE HOTTEST CHATTERS',
    'Onlyfans Recruitment for Chatters',
    'OF Chatters Hiring (2)',
    'OnlyFans Chatters (PH Based)',
    'OnlyFans Chatters – Paid Remote Roles',
  ],
}

const DAY_OFFSETS: Record<1|2|3, number> = { 1: 0, 2: 17, 3: 34 }

// ── Facebook job posts ────────────────────────────────────────────────────────
const JOB_POSTS = [
  `🚨 WE'RE HIRING — Online Chatter (Remote) 🇵🇭

NovaVoir is looking for motivated individuals based in the Philippines to join our growing remote team.

Position Details:
• 8 hours per day / 6 days per week
• Hourly rate + commission structure
• Weekly pay
• Full training provided
• Opportunity to progress into senior & higher-paying roles

Requirements:
✅ Philippines-based only
✅ Strong written English
✅ 50+ WPM typing speed
✅ Previous experience preferred (not essential)
✅ Reliable internet connection
✅ Receptive to feedback and coaching
✅ Laptop or Android device

We offer competitive pay, strong bonus incentives, and a clear progression path for high performers.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `💼 HIRING NOW — Remote Chatter Position 🇵🇭

Are you based in the Philippines and looking for a well-paying remote role with real progression opportunities?

We're NovaVoir — a professional OFM agency — and we're expanding our team.

What's in it for you?
💰 Hourly rate + commission
📈 Weekly bonuses & performance incentives
🚀 Clear path to progress into senior, higher-paying roles
🏡 100% remote — work from home
📋 Full onboarding & training provided

What we need from you:
→ Philippines-based
→ Excellent written English
→ 50+ WPM typing speed
→ 8 hours/day, 6 days/week availability
→ Previous chatter experience preferred
→ Someone who takes feedback seriously and wants to grow

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `HIRING: Online Chatter — Philippines Only

We are a growing OFM management agency looking to add experienced chatters to our team.

The role:
- Remote / work from home
- 8 hours per day, 6 days per week
- Hourly base pay + commission
- Bonus incentives for strong performance
- Progression available into higher-paying senior roles

Requirements:
- Based in the Philippines
- Strong written English (C1 level preferred)
- Minimum 50 WPM typing speed
- Prior chatter or customer service experience preferred
- Stable internet connection
- Laptop or Android device
- Coachable, reliable and self-motivated

Weekly pay. Full training provided. Immediate start available.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `👋 Let me get straight to it — we're hiring.

NovaVoir is a professional content management agency and we're looking for Online Chatters based in the Philippines to join our remote team.

This isn't just another chatter role. We offer a genuine progression path — strong performers move into senior positions with higher pay. We invest in our team and we expect the best in return.

Here's what the role looks like:
📍 Philippines-based only
⏰ 8 hours a day, 6 days a week
💵 Hourly rate + commission + weekly bonuses
💻 Fully remote — laptop or Android required
📶 Stable internet connection needed

What we're looking for:
— Excellent written English
— 50+ WPM typing speed
— Previous experience in chatting or online customer service preferred
— Someone who genuinely listens to feedback and acts on it
— Reliable, professional, and ready to commit

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `⭐ HIGH PERFORMERS WANTED — Remote Chatter Role ⭐

NovaVoir is hiring Online Chatters in the Philippines.

We're looking for people who are serious about their work, open to learning, and motivated by performance-based earnings. If you type fast, write well, and want to grow — this is for you.

THE ROLE:
✦ 8 hours/day — 6 days/week
✦ Hourly base + commission
✦ Weekly bonuses for hitting targets
✦ Progression into senior roles for top performers
✦ Full training & onboarding provided
✦ 100% remote

REQUIREMENTS:
✦ Philippines-based only
✦ Strong written English
✦ 50+ WPM typing speed
✦ Previous chatter experience preferred
✦ Stable internet + laptop or Android device
✦ Receptive to feedback — we coach our team to succeed

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `💬 REMOTE CHATTER OPPORTUNITY — Philippines Only

We are a professional content management agency actively hiring Online Chatters to join our expanding team.

This is a legitimate, well-paying remote role with real growth potential for the right candidates.

About the role:
→ 100% remote / work from home
→ 8 hours per day, 6 days per week
→ Hourly base rate + commission
→ Weekly pay + performance bonuses
→ Senior roles available for high performers

What we're looking for:
→ Philippines-based applicants only
→ Excellent written English
→ Minimum 50 WPM typing speed
→ Previous chatter experience preferred
→ Stable internet connection
→ Laptop or Android device
→ Coachable and reliable

Full training and onboarding provided from day one.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `🌟 NOW RECRUITING — Online Chatter (WFH) 🇵🇭

NovaVoir is expanding and we want YOU on our team.

If you're disciplined, a strong communicator, and looking for a remote role that actually rewards hard work — read on.

The opportunity:
🏡 Fully remote — work from anywhere in the Philippines
💵 Hourly pay + commission + weekly bonuses
📊 Performance incentives that actually pay out
🎯 Real progression — top performers move up fast
📚 Full training from day one

What you need:
✔ Based in the Philippines
✔ Excellent written English
✔ 50 WPM minimum typing speed
✔ 8 hours/day, 6 days/week commitment
✔ Previous chatter experience a strong advantage
✔ Stable internet + laptop or Android
✔ Open to coaching and feedback

We're not looking for passengers — we're building a team of high performers who want to grow with us.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `OPEN POSITION: Online Chatter — Remote 🇵🇭

Agency: NovaVoir
Location: Remote (Philippines-based only)
Hours: 8 hours/day — 6 days/week
Pay: Hourly rate + commission + weekly bonuses
Start: Immediate

About the role:
We manage content for high-traffic accounts and need reliable, skilled chatters who can deliver consistently. You'll be fully trained, supported, and rewarded for strong performance. High performers have a clear path into senior roles with increased earning potential.

Who we're looking for:
• Philippines-based
• Strong written English — C1 preferred
• Minimum 50 WPM typing speed
• Prior chatter or customer service experience preferred
• Stable internet + laptop or Android device
• Disciplined, coachable and professional

This is a legitimate long-term opportunity for the right person.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `💰 EARN FROM HOME — Chatter Role Available 🇵🇭

Are you a fast typer with great English and a reliable internet connection? NovaVoir wants to hear from you.

We're hiring remote Online Chatters based in the Philippines for an immediate start.

What the job involves:
— Online messaging and client communication
— 8 hour shifts, 6 days a week
— Working independently from home
— Following training guidelines and team feedback

What you earn:
— Hourly base rate
— Commission on top
— Weekly performance bonuses
— Higher pay as you progress into senior roles

What we need:
— Philippines-based only
— Excellent written English
— 50+ WPM typing speed
— Previous chatter experience preferred
— Laptop or Android + stable internet
— Someone who is coachable and consistent

Full training provided. Weekly pay. Real growth opportunity.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,

  `🔥 WE ARE HIRING — And We Pay Well 🔥

NovaVoir is a professional OFM management agency looking for serious Online Chatters in the Philippines.

We're not your average agency. We train you properly, pay you on time every week, and reward the people who put in the effort. If you're looking for something real — this is it.

The role:
✅ 100% remote — work from home
✅ 8 hours/day, 6 days/week
✅ Hourly rate + commission
✅ Weekly bonuses for top performance
✅ Progression into senior, higher-paying positions

What we expect:
✅ Philippines-based only
✅ Strong written English
✅ 50 WPM minimum typing speed
✅ Previous chatter experience is a big plus
✅ Stable internet connection
✅ Laptop or Android device
✅ Coachable, consistent and professional

If you're serious about this, we're serious about you.

📩 To apply, message us on TeIegram: @Novavoirr
Send the word CHAT to get started 👇`,
]

// ── Facebook group URLs ───────────────────────────────────────────────────────
const GROUP_URLS = [
  'https://www.facebook.com/share/g/18wb7pRJ7u/',
  'https://www.facebook.com/share/g/18dY4UUz2R/',
  'https://www.facebook.com/share/g/1aeFgAvcVf/',
  'https://www.facebook.com/share/g/1BKpV44yEP/',
  'https://www.facebook.com/share/g/1Cz6hCqkjW/',
  'https://www.facebook.com/share/g/14fpeajerS2/',
  'https://www.facebook.com/share/g/196WrTHJkk/',
  'https://www.facebook.com/share/g/1bckXFZiLb/',
  'https://www.facebook.com/share/g/1CkXxNgoK8/',
  'https://www.facebook.com/share/g/1EboXe4FPA/',
  'https://www.facebook.com/share/g/1YLNP41QWC/',
  'https://www.facebook.com/share/g/1CqrPbvgJc/',
  'https://www.facebook.com/groups/629127132415725/',
  'https://www.facebook.com/share/g/1EUn1Jc6ef/',
  'https://www.facebook.com/share/g/1DZNGSp54X/',
  'https://www.facebook.com/share/g/1FjMNW4rVH/',
  'https://www.facebook.com/share/g/1BBWLPzak8/',
  'https://www.facebook.com/share/g/18cFimxdyL/',
  'https://www.facebook.com/share/g/1Cg2hPDG4Q/',
  'https://www.facebook.com/share/g/1BQtLvmk4m/',
  'https://www.facebook.com/share/g/1Drk4r5oHC/',
  'https://www.facebook.com/share/g/1HPSZKwNDQ/',
  'https://www.facebook.com/share/g/1ZYm4X9DCn/',
  'https://www.facebook.com/share/g/1Ndjmymkhh/',
  'https://www.facebook.com/share/g/1EKwQNtWoi/',
  'https://www.facebook.com/share/g/1HJacmHXFo/',
  'https://www.facebook.com/share/g/18zSAdBxFM/',
  'https://www.facebook.com/share/g/1AN6w3Lkdk/',
  'https://www.facebook.com/share/g/1BYrV62JS4/',
  'https://www.facebook.com/groups/hirepinas/',
  'https://www.facebook.com/groups/1052890199804839/',
  'https://www.facebook.com/groups/518217124700195/',
  'https://www.facebook.com/groups/1314905485845522/',
  'https://www.facebook.com/groups/1438815593560625/',
  'https://www.facebook.com/groups/hiringworkfromhomevirtualassistantonlinew/',
  'https://www.facebook.com/groups/1854285004653779/',
  'https://www.facebook.com/groups/1456335585299182/',
  'https://www.facebook.com/groups/162923633728607/',
  'https://www.facebook.com/groups/1413046682264750/',
  'https://www.facebook.com/groups/1312171792615577/',
  'https://www.facebook.com/groups/2654512094929834/',
  'https://www.facebook.com/groups/2034602940290196/',
  'https://www.facebook.com/groups/chathiring/',
  'https://www.facebook.com/groups/1198689148471040/',
  'https://www.facebook.com/groups/176712432469204/',
  'https://www.facebook.com/groups/529433685828173/',
  'https://www.facebook.com/groups/1032659705691838/',
  'https://www.facebook.com/groups/4018610995034774/',
  'https://www.facebook.com/groups/1394801708819787/',
]

// ── Reddit subreddits ─────────────────────────────────────────────────────────
const SUBREDDITS = [
  { name: 'r/freelance_forhire',     url: 'https://www.reddit.com/r/freelance_forhire/' },
  { name: 'r/jobph',                 url: 'https://www.reddit.com/r/jobph/' },
  { name: 'r/RecruitingHiringPH',    url: 'https://www.reddit.com/r/RecruitingHiringPH/' },
  { name: 'r/PaidOnlineJobs',        url: 'https://www.reddit.com/r/PaidOnlineJobs/' },
  { name: 'r/VirtualAssistantPhil',  url: 'https://www.reddit.com/r/VirtualAssistantPhil/' },
  { name: 'r/VirtualExecAssistants', url: 'https://www.reddit.com/r/VirtualExecAssistants/' },
  { name: 'r/OFChatterJob',          url: 'https://www.reddit.com/r/OFChatterJob/' },
]

// ── Telegram groups ───────────────────────────────────────────────────────────
const TELEGRAM_GROUPS = [
  { name: 'OFM Board Jobs',   url: 'https://t.me/ofmboardj' },
  { name: 'Only OFM Jobs',    url: 'https://t.me/onlyofmjobs' },
  { name: 'Prime Club OFM',   url: 'https://t.me/PrimeClubOFM' },
  { name: 'OFM Jobs',         url: 'https://t.me/ofmjobs' },
  { name: 'VA Search',        url: 'https://t.me/vasearch' },
  { name: 'OFM Hiring',       url: 'https://t.me/OFM_Hiring' },
  { name: 'PH VA Chatters',   url: 'https://t.me/PHVAChatters' },
]

// ── Telegram posts ────────────────────────────────────────────────────────────
const TELEGRAM_POSTS = [
  `🔥 CHATTER WANTED — Earn From Home 🇵🇭

We're NovaVoir. We pay well, train properly and promote fast.
No time wasters. Serious candidates only.

💰 Hourly rate + commission
📈 Weekly performance bonuses
🚀 Progress into senior roles fast
🏡 100% remote — Philippines only
📚 Full training provided

⏰ 8 hours/day — 6 days/week

What we need:
→ Strong written English
→ 50+ WPM typing speed
→ Previous chatter experience preferred
→ Laptop or Android + stable internet
→ Coachable and committed

📩 Message us on Telegram: @Novavoirr
Send the word CHAT to apply 👇`,

  `💸 ONLINE CHATTER — Philippines Only 🇵🇭

Tired of low-paying remote work? NovaVoir offers real money and real progression.

🔥 Hourly base + commission
🔥 Weekly bonuses that actually pay out
🔥 Senior roles for top performers
🔥 Full remote — work from your own home
🔥 Paid weekly, immediate start available

⏰ 8 hours/day — 6 days/week

Requirements:
✅ Philippines-based only
✅ Excellent written English
✅ 50+ WPM typing speed
✅ Chatter experience preferred
✅ Stable internet + laptop or Android
✅ Professional and coachable

Apply now. Limited spots available. 🚀

📩 Message us on Telegram: @Novavoirr
Send the word CHAT to apply 👇`,

  `⚡ NOW HIRING — Remote Chatter 🇵🇭

NovaVoir is growing fast and we need serious chatters to grow with us.

What you get:
💵 Hourly pay + commission
🎯 Weekly bonuses for hitting targets
📊 Clear progression into higher-paying roles
🏡 Work from home — Philippines only
📋 Full training and support from day one

⏰ 8 hours/day — 6 days/week

What you need:
→ Philippines-based
→ Strong written English
→ 50+ WPM typing speed
→ Previous chatter experience a plus
→ Laptop or Android + stable connection
→ Ready to learn and grow

Serious applicants only. Message now. 🚀

📩 Message us on Telegram: @Novavoirr
Send the word CHAT to apply 👇`,

  `🏆 TOP AGENCY HIRING CHATTERS — 🇵🇭 Philippines

NovaVoir manages high-traffic accounts and we need the best people on our team.

Here's the deal:
💰 Hourly rate + commission structure
📈 Performance bonuses paid every week
🚀 Fast track to senior roles for top performers
🏡 Fully remote — no commute, work from home
📚 Comprehensive training from day one

⏰ 8 hours/day — 6 days/week

Who we're looking for:
✔ Philippines-based only
✔ Excellent written English
✔ Minimum 50 WPM typing speed
✔ Previous chatter experience preferred
✔ Stable internet + laptop or Android
✔ Hungry, coachable and consistent

If you want to work with the best — apply now. 🚀

📩 Message us on Telegram: @Novavoirr
Send the word CHAT to apply 👇`,

  `🚨 IMMEDIATE START — Online Chatter Needed 🇵🇭

NovaVoir has spots open right now. We're hiring fast.

💵 Hourly base rate + commission
🎯 Weekly bonuses for strong performers
📊 Progression into senior, higher-paid roles
🏡 100% work from home
📚 Full onboarding and training included

⏰ 8 hours/day — 6 days/week

You must have:
→ Philippines-based location
→ Strong written English
→ 50+ WPM typing speed
→ Previous chatter experience preferred
→ Laptop or Android + stable internet
→ Professional attitude and open to feedback

Spots are filling fast. Don't wait. 🚀

📩 Message us on Telegram: @Novavoirr
Send the word CHAT to apply 👇`,
]

// ── Reddit posts (title + body) ───────────────────────────────────────────────
const REDDIT_POSTS: { title: string; body: string }[] = [
  {
    title: '[HIRING] Online Chatter – Remote | Philippines-Based | NovaVoir',
    body: `We're NovaVoir, a professional OFM management agency, and we're hiring Online Chatters based in the Philippines.

**The role:**
- 100% remote / work from home
- 8 hours per day, 6 days per week
- Hourly base rate + commission
- Weekly pay + performance bonuses
- Clear progression path into senior, higher-paying roles

**Requirements:**
- Philippines-based only
- Strong written English
- 50+ WPM typing speed
- Previous chatter or customer service experience preferred
- Stable internet connection + laptop or Android device
- Coachable and self-motivated

Full training and onboarding provided from day one.

To apply, message us on Telegram: @Novavoirr — send the word CHAT to get started.`,
  },
  {
    title: '[HIRING] Remote OFM Chatter Position – Weekly Pay | Philippines Only',
    body: `NovaVoir is expanding its chatter team and we're looking for driven, communicative individuals based in the Philippines.

**What you'll be doing:**
Online messaging and client interaction on behalf of content creators we manage.

**What we offer:**
- Hourly pay + commission structure
- Weekly pay every Friday
- Performance bonuses
- Full onboarding and ongoing training
- Genuine progression into senior roles for top performers

**What we need from you:**
- Based in the Philippines
- Excellent written English (C1 preferred)
- Minimum 50 WPM typing speed
- 8 hours/day, 6 days/week availability
- Previous chatter experience is a strong advantage
- Laptop or Android + stable internet
- Open to coaching and feedback

Immediate start available.

Apply via Telegram: @Novavoirr — send the word CHAT.`,
  },
  {
    title: '[FOR HIRE SEEKER / HIRING] Online Chatter Role – Remote PH – NovaVoir',
    body: `We are a professional content management agency hiring Online Chatters in the Philippines.

This is a legitimate, long-term remote opportunity with real earning potential and a structured progression path.

**Role overview:**
- Remote / WFH
- 8 hrs/day — 6 days/week
- Hourly base + commission
- Weekly bonuses for strong performance
- Senior roles available for high performers

**Who we're looking for:**
- Philippines-based applicants
- Strong written English
- 50+ WPM typing speed
- Prior chatter experience preferred (not essential)
- Reliable internet + laptop or Android
- Disciplined, professional, and receptive to feedback

Training provided. Immediate start. Weekly pay.

To apply: Telegram @Novavoirr — send the word CHAT.`,
  },
  {
    title: '[HIRING] OFM Online Chatter – WFH Philippines – Hourly + Commission',
    body: `Hi all — NovaVoir is hiring Online Chatters based in the Philippines.

We manage content for high-traffic accounts and need reliable, skilled communicators who can deliver consistently. If you've done chatter work before, we want to hear from you.

**The opportunity:**
- 100% remote from anywhere in the Philippines
- 8 hours/day, 6 days/week
- Hourly rate + commission + weekly performance bonuses
- Full training from day one
- Real progression — top performers move into senior roles with higher pay

**Requirements:**
- Philippines-based only
- Strong written English
- 50+ WPM
- Previous chatter or CS experience preferred
- Laptop or Android + stable internet
- Coachable and consistent

Apply on Telegram: @Novavoirr — send CHAT to get started.`,
  },
  {
    title: '[HIRING] High-Paying Remote Chatter Role – Philippines | Weekly Bonuses',
    body: `NovaVoir is a growing OFM agency and we're actively looking for Online Chatters based in the Philippines.

We invest in our team — proper training, clear expectations, and real rewards for strong performance. If you're serious about building a remote career, this is worth reading.

**The role:**
- Fully remote / WFH
- 8 hours/day, 6 days/week
- Hourly base + commission
- Weekly pay + performance bonuses
- Progression into senior positions for high performers

**What we need:**
- Philippines-based
- Excellent written English
- 50 WPM minimum typing speed
- Previous chatter experience a strong advantage
- Stable internet + laptop or Android
- Coachable, reliable and professional

Full onboarding provided. Immediate start available.

Telegram: @Novavoirr — send the word CHAT to apply.`,
  },
  {
    title: '[HIRING] Online Chatter – Immediate Start – Remote Philippines',
    body: `We are NovaVoir, a professional OFM management agency, and we're looking to add chatters to our remote team right now.

**Position details:**

| | |
|---|---|
| Location | Remote — Philippines only |
| Hours | 8 hrs/day, 6 days/week |
| Pay | Hourly + commission |
| Bonuses | Weekly performance incentives |
| Start | Immediate |

**Requirements:**
- Philippines-based only
- Strong written English (C1 preferred)
- Minimum 50 WPM typing speed
- Prior chatter or customer service experience preferred
- Laptop or Android + reliable internet
- Self-motivated, coachable, and consistent

Full training provided. This is a genuine long-term role with clear growth potential.

To apply: message @Novavoirr on Telegram and send the word CHAT.`,
  },
  {
    title: '[HIRING] Remote OFM Chatter – Weekly Pay + Bonuses | NovaVoir PH',
    body: `Looking for motivated Philippines-based individuals to join our growing chatter team at NovaVoir.

We're not your average agency. We pay on time, every week. We train you properly. And we reward people who perform.

**The role:**
- 100% remote
- 8 hours/day — 6 days/week
- Hourly base rate + commission
- Weekly bonuses for hitting targets
- Senior roles available for high performers

**Who we want:**
- Philippines-based only
- Excellent written English
- 50+ WPM typing speed
- Previous chatter experience is a big plus
- Stable internet connection
- Laptop or Android device
- Someone who listens to feedback and acts on it

If you're serious about a remote career, we're serious about building you up.

Apply via Telegram: @Novavoirr — send CHAT to start.`,
  },
  {
    title: '[HIRING] Online Chatter Position Open – OFM Agency – Philippines Remote',
    body: `NovaVoir has an open position for an Online Chatter based in the Philippines.

We manage content for a growing roster of creators and need reliable team members who can communicate well, follow guidance, and deliver consistently over time.

**What the role involves:**
- Online messaging and client engagement
- Following trained scripts and guidelines
- 8-hour shifts, 6 days a week
- Working from home — no commute, no office

**What you earn:**
- Hourly base rate
- Commission on performance
- Weekly bonuses
- Increased pay as you progress into senior roles

**Requirements:**
- Philippines-based
- Strong written English
- 50+ WPM typing speed
- Prior chatter experience preferred
- Laptop or Android + stable internet
- Coachable and consistent

Telegram: @Novavoirr — message with the word CHAT to apply.`,
  },
  {
    title: '[HIRING] WFH Chatter Role | Philippines | Hourly Rate + Commission | NovaVoir',
    body: `Are you a fast typer with strong English and a stable internet connection? We want to hear from you.

NovaVoir is hiring Online Chatters in the Philippines for an immediate start.

**The opportunity:**
- Fully remote — work from home
- 8 hours per day, 6 days per week
- Hourly rate + commission structure
- Weekly pay + performance incentives
- Clear path to senior roles for strong performers

**We need someone who is:**
- Based in the Philippines
- An excellent written communicator in English
- Typing at 50+ WPM
- Available for full-time hours
- Experienced in chatting or online customer service (preferred)
- Reliable, professional and open to ongoing coaching

Full training from day one. Real growth opportunity. Weekly pay.

To apply: Telegram @Novavoirr — send the word CHAT.`,
  },
  {
    title: '[HIRING] Serious Chatters Wanted – Remote PH – Real Pay, Real Growth | NovaVoir',
    body: `NovaVoir is hiring and we're looking for people who are serious about their work.

If you type fast, write well, take feedback on board, and want to build a legitimate remote career — this role is for you.

**What we offer:**
- 100% remote / WFH
- 8 hours/day, 6 days/week
- Hourly base + commission
- Weekly bonuses for high performance
- Genuine progression into senior, better-paid roles
- Full training and onboarding from day one

**What we require:**
- Philippines-based only
- Excellent written English
- Minimum 50 WPM typing speed
- Previous chatter experience preferred
- Stable internet + laptop or Android
- Coachable, consistent and professional

We invest in our team. We expect the same in return.

Apply on Telegram: @Novavoirr — send the word CHAT to get started.`,
  },
]

// ── Helpers ───────────────────────────────────────────────────────────────────
const POST_COLORS = ['#F97316','#3B82F6','#22C55E','#EC4899','#EAB308','#06B6D4','#8B5CF6','#EF4444','#F59E0B','#10B981']

function todayStr() { return new Date().toISOString().slice(0, 10) }

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1,3),16)
  const g = parseInt(hex.slice(3,5),16)
  const b = parseInt(hex.slice(5,7),16)
  return `${r},${g},${b}`
}

function seededRand(seed: number): () => number {
  let s = seed
  return function() {
    s = Math.imul(1664525, s) + 1013904223 | 0
    return (s >>> 0) / 0x100000000
  }
}

function getDailyRedditAssignment(): number[] {
  const seed = todayStr().split('').reduce((acc, c) => acc * 31 + c.charCodeAt(0), 1)
  const rand = seededRand(seed)
  const posts = [0,1,2,3,4,5,6,7,8,9]
  for (let i = posts.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [posts[i], posts[j]] = [posts[j], posts[i]]
  }
  return posts
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function RecruitmentPage() {
  const [platform, setPlatform]     = useState<'facebook'|'reddit'|'telegram'>('facebook')
  const [tgSession, setTgSession]   = useState<1|2>(1)
  const [activeDay, setActiveDay]   = useState<1|2|3>(1)
  const [checked, setChecked]       = useState<Set<string>>(new Set())
  const [copiedKey, setCopiedKey]   = useState<string|null>(null)
  const [expandedPost, setExpandedPost] = useState<number|null>(null)
  const lastActionRef               = useRef(0)

  function syncChecklist() {
    // Don't overwrite local state within 10s of a user action
    if (Date.now() - lastActionRef.current < 10000) return
    fetch(`/api/recruitment-checklist?date=${todayStr()}`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.keys)) setChecked(new Set(d.keys)) })
      .catch(() => {})
  }

  useEffect(() => {
    // Initial load always runs regardless of lastAction
    fetch(`/api/recruitment-checklist?date=${todayStr()}`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.keys)) setChecked(new Set(d.keys)) })
      .catch(() => {})

    const interval = setInterval(syncChecklist, 10000)
    return () => clearInterval(interval)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function toggleCheck(key: string) {
    const nowChecked = !checked.has(key)
    lastActionRef.current = Date.now()
    // Optimistic update
    setChecked(prev => {
      const next = new Set(prev)
      if (nowChecked) next.add(key); else next.delete(key)
      return next
    })
    // Save to DB, revert on failure
    fetch('/api/recruitment-checklist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, date: todayStr(), checked: nowChecked }),
    })
      .then(r => r.json())
      .then(d => {
        if (d.error) {
          // Revert if save failed
          setChecked(prev => {
            const next = new Set(prev)
            if (nowChecked) next.delete(key); else next.add(key)
            return next
          })
        }
      })
      .catch(() => {
        setChecked(prev => {
          const next = new Set(prev)
          if (nowChecked) next.delete(key); else next.add(key)
          return next
        })
      })
  }

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  function resetCurrent() {
    // Remove all keys for today matching the current platform/context
    const prefix = platform === 'facebook' ? `fb-${activeDay}-`
      : platform === 'reddit' ? 'reddit-'
      : `tg-s${tgSession}-`
    const toRemove = Array.from(checked).filter(k => k.startsWith(prefix))
    setChecked(prev => {
      const next = new Set(prev)
      toRemove.forEach(k => next.delete(k))
      return next
    })
    toRemove.forEach(k =>
      fetch('/api/recruitment-checklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: k, date: todayStr(), checked: false }),
      }).catch(() => {})
    )
  }

  const redditAssignment = getDailyRedditAssignment()

  // ── Facebook vars
  const fbGroups   = DAYS[activeDay]
  const fbOffset   = DAY_OFFSETS[activeDay]
  const fbDone     = fbGroups.filter((_, i) => checked.has(`fb-${activeDay}-${i}`)).length
  const fbProgress = Math.round((fbDone / fbGroups.length) * 100)

  // ── Reddit vars
  const redditDone     = SUBREDDITS.filter((_, i) => checked.has(`reddit-${i}`)).length
  const redditProgress = Math.round((redditDone / SUBREDDITS.length) * 100)

  // ── Telegram vars
  const tgDone     = TELEGRAM_GROUPS.filter((_, i) => checked.has(`tg-s${tgSession}-${i}`)).length
  const tgProgress = Math.round((tgDone / TELEGRAM_GROUPS.length) * 100)

  return (
    <div style={{ background: BG, minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: 'inherit', color: '#fff' }}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{ padding: '28px 32px 0', borderBottom: `1px solid ${BORDER}` }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 4px' }}>Recruitment</h1>
        <p style={{ color: MUTED, fontSize: 13, margin: '0 0 20px' }}>Daily posting checklists</p>

        {/* Platform tabs */}
        <div style={{ display: 'flex', gap: 2, marginBottom: -1 }}>
          <button
            onClick={() => setPlatform('facebook')}
            style={{
              padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 700,
              color: platform === 'facebook' ? '#fff' : MUTED,
              borderBottom: platform === 'facebook' ? '2px solid #1877F2' : '2px solid transparent',
              marginBottom: -1, transition: 'all 0.15s',
            }}
          >
            📘 Facebook
          </button>
          <button
            onClick={() => setPlatform('reddit')}
            style={{
              padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 700,
              color: platform === 'reddit' ? '#fff' : MUTED,
              borderBottom: platform === 'reddit' ? '2px solid #FF4500' : '2px solid transparent',
              marginBottom: -1, transition: 'all 0.15s',
            }}
          >
            🟠 Reddit
          </button>
          <button
            onClick={() => setPlatform('telegram')}
            style={{
              padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 700,
              color: platform === 'telegram' ? '#fff' : MUTED,
              borderBottom: platform === 'telegram' ? '2px solid #229ED9' : '2px solid transparent',
              marginBottom: -1, transition: 'all 0.15s',
            }}
          >
            ✈️ Telegram
          </button>
        </div>
      </div>

      {/* ── Content ────────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, padding: '28px 32px', overflowY: 'auto' }}>

        {/* ══════════════════════════ FACEBOOK ══════════════════════════════ */}
        {platform === 'facebook' && (
          <>
            {/* Day tabs + progress */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {([1, 2, 3] as const).map(d => {
                  const dayGroups = DAYS[d]
                  const dayDone   = dayGroups.filter((_, i) => checked.has(`fb-${d}-${i}`)).length
                  const isActive  = activeDay === d
                  return (
                    <button
                      key={d}
                      onClick={() => setActiveDay(d)}
                      style={{
                        padding: '8px 20px', borderRadius: 8,
                        border: `1px solid ${isActive ? '#1877F2' : BORDER}`,
                        background: isActive ? 'rgba(24,119,242,0.12)' : 'transparent',
                        color: isActive ? '#1877F2' : MUTED,
                        fontSize: 13, fontWeight: isActive ? 700 : 400,
                        cursor: 'pointer', transition: 'all 0.15s',
                        display: 'flex', alignItems: 'center', gap: 8,
                      }}
                    >
                      Day {d}
                      <span style={{
                        fontSize: 11, padding: '1px 6px', borderRadius: 99,
                        background: dayDone === dayGroups.length ? 'rgba(34,197,94,0.2)' : 'rgba(255,255,255,0.08)',
                        color: dayDone === dayGroups.length ? '#22C55E' : '#888',
                        fontWeight: 700,
                      }}>
                        {dayDone}/{dayGroups.length}
                      </span>
                    </button>
                  )
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13, color: MUTED }}>{fbDone} of {fbGroups.length} posted today</span>
                <button onClick={resetCurrent} style={{ fontSize: 12, color: '#EF4444', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 6, padding: '5px 12px', cursor: 'pointer' }}>
                  Reset Day
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div style={{ height: 4, background: '#1a1a1a', borderRadius: 99, marginBottom: 24, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${fbProgress}%`, background: fbProgress === 100 ? '#22C55E' : '#1877F2', borderRadius: 99, transition: 'width 0.3s' }} />
            </div>

            {/* Job Posts Preview */}
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, marginBottom: 24, overflow: 'hidden' }}>
              <button
                onClick={() => setExpandedPost(expandedPost !== null ? null : 0)}
                style={{ width: '100%', padding: '14px 18px', background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}
              >
                <span>📋 View & Copy Job Posts (10 unique posts)</span>
                <span style={{ color: MUTED, fontSize: 12 }}>{expandedPost !== null ? '▲ Hide' : '▼ Show'}</span>
              </button>

              {expandedPost !== null && (
                <div style={{ borderTop: `1px solid ${BORDER}`, padding: '16px 18px' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                    {JOB_POSTS.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setExpandedPost(i)}
                        style={{
                          padding: '5px 12px', borderRadius: 6, border: `1px solid ${expandedPost === i ? POST_COLORS[i] : BORDER}`,
                          background: expandedPost === i ? `rgba(${hexToRgb(POST_COLORS[i])},0.12)` : 'transparent',
                          color: expandedPost === i ? POST_COLORS[i] : MUTED,
                          fontSize: 12, fontWeight: expandedPost === i ? 700 : 400, cursor: 'pointer',
                        }}
                      >
                        Post {i + 1}
                      </button>
                    ))}
                  </div>

                  <div style={{ background: CARD2, border: `1px solid ${BORDER}`, borderRadius: 8, padding: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: POST_COLORS[expandedPost], background: `rgba(${hexToRgb(POST_COLORS[expandedPost])},0.12)`, padding: '3px 10px', borderRadius: 4 }}>
                        Post {expandedPost + 1}
                      </span>
                      <button
                        onClick={() => copyText(`preview-${expandedPost}`, JOB_POSTS[expandedPost])}
                        style={{
                          padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700,
                          background: copiedKey === `preview-${expandedPost}` ? 'rgba(34,197,94,0.15)' : '#1877F2',
                          color: copiedKey === `preview-${expandedPost}` ? '#22C55E' : '#fff',
                          transition: 'all 0.15s',
                        }}
                      >
                        {copiedKey === `preview-${expandedPost}` ? '✓ Copied!' : 'Copy Post'}
                      </button>
                    </div>
                    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13, color: '#ccc', lineHeight: 1.7, fontFamily: 'inherit' }}>
                      {JOB_POSTS[expandedPost]}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Group list */}
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>Day {activeDay} Groups</span>
                <span style={{ fontSize: 12, color: MUTED }}>Groups {fbOffset + 1}–{fbOffset + fbGroups.length}</span>
              </div>

              {fbGroups.map((group, i) => {
                const globalIndex = fbOffset + i
                const postIndex   = globalIndex % 10
                const postColor   = POST_COLORS[postIndex]
                const checkKey    = `fb-${activeDay}-${i}`
                const isDone      = checked.has(checkKey)
                const copyKey     = `fbgroup-${activeDay}-${i}`
                const isCopied    = copiedKey === copyKey

                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 14,
                      padding: '13px 18px',
                      borderBottom: i < fbGroups.length - 1 ? `1px solid ${BORDER}` : 'none',
                      background: isDone ? 'rgba(34,197,94,0.04)' : 'transparent',
                      opacity: isDone ? 0.6 : 1,
                      transition: 'all 0.15s',
                    }}
                  >
                    <button
                      onClick={() => toggleCheck(checkKey)}
                      style={{
                        width: 22, height: 22, borderRadius: 5, flexShrink: 0,
                        border: `2px solid ${isDone ? '#22C55E' : '#333'}`,
                        background: isDone ? '#22C55E' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', transition: 'all 0.15s',
                      }}
                    >
                      {isDone && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>

                    <span style={{ fontSize: 11, color: MUTED, minWidth: 24, textAlign: 'right', flexShrink: 0 }}>
                      {globalIndex + 1}
                    </span>

                    <span style={{ fontSize: 13, fontWeight: 500, flex: 1, color: isDone ? '#666' : '#ddd', textDecoration: isDone ? 'line-through' : 'none' }}>
                      {group}
                    </span>

                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 4, flexShrink: 0,
                      background: `rgba(${hexToRgb(postColor)},0.12)`,
                      color: postColor,
                      border: `1px solid rgba(${hexToRgb(postColor)},0.25)`,
                    }}>
                      Post {postIndex + 1}
                    </span>

                    <a
                      href={GROUP_URLS[globalIndex]}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '6px 12px', borderRadius: 6, border: '1px solid #2a2a2a',
                        fontSize: 12, fontWeight: 600, flexShrink: 0, textDecoration: 'none',
                        background: 'transparent', color: '#888',
                        display: 'flex', alignItems: 'center', gap: 5,
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                        <polyline points="15 3 21 3 21 9"/>
                        <line x1="10" y1="14" x2="21" y2="3"/>
                      </svg>
                      Open
                    </a>

                    <button
                      onClick={() => copyText(copyKey, JOB_POSTS[postIndex])}
                      style={{
                        padding: '6px 14px', borderRadius: 6, border: 'none', cursor: 'pointer',
                        fontSize: 12, fontWeight: 700, flexShrink: 0,
                        background: isCopied ? 'rgba(34,197,94,0.15)' : '#1877F2',
                        color: isCopied ? '#22C55E' : '#fff',
                        transition: 'all 0.15s',
                      }}
                    >
                      {isCopied ? '✓ Copied' : 'Copy Post'}
                    </button>
                  </div>
                )
              })}
            </div>

            {fbDone === fbGroups.length && (
              <div style={{ marginTop: 20, padding: '16px 20px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 10, textAlign: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#22C55E' }}>✓ All {fbGroups.length} groups posted for Day {activeDay}!</span>
              </div>
            )}
          </>
        )}

        {/* ══════════════════════════ REDDIT ════════════════════════════════ */}
        {platform === 'reddit' && (
          <>
            {/* Header row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#fff' }}>7 Subreddits — Post Daily</span>
                <span style={{ fontSize: 13, color: MUTED, marginLeft: 12 }}>Posts rotate automatically each day</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13, color: MUTED }}>{redditDone} of {SUBREDDITS.length} posted today</span>
                <button onClick={resetCurrent} style={{ fontSize: 12, color: '#EF4444', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 6, padding: '5px 12px', cursor: 'pointer' }}>
                  Reset
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div style={{ height: 4, background: '#1a1a1a', borderRadius: 99, marginBottom: 24, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${redditProgress}%`, background: redditProgress === 100 ? '#22C55E' : '#FF4500', borderRadius: 99, transition: 'width 0.3s' }} />
            </div>

            {/* Subreddit list */}
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>Subreddits</span>
                <span style={{ fontSize: 12, color: MUTED }}>Today&apos;s post assignment resets at midnight</span>
              </div>

              {SUBREDDITS.map((sub, i) => {
                const postIndex = redditAssignment[i]
                const post      = REDDIT_POSTS[postIndex]
                const postColor = POST_COLORS[postIndex]
                const checkKey  = `reddit-${i}`
                const isDone    = checked.has(checkKey)
                const titleKey  = `reddit-title-${i}`
                const bodyKey   = `reddit-body-${i}`

                return (
                  <div
                    key={i}
                    style={{
                      borderBottom: i < SUBREDDITS.length - 1 ? `1px solid ${BORDER}` : 'none',
                      background: isDone ? 'rgba(34,197,94,0.04)' : 'transparent',
                      opacity: isDone ? 0.65 : 1,
                      transition: 'all 0.15s',
                    }}
                  >
                    {/* Main row */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px' }}>
                      {/* Checkbox */}
                      <button
                        onClick={() => toggleCheck(checkKey)}
                        style={{
                          width: 22, height: 22, borderRadius: 5, flexShrink: 0,
                          border: `2px solid ${isDone ? '#22C55E' : '#333'}`,
                          background: isDone ? '#22C55E' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', transition: 'all 0.15s',
                        }}
                      >
                        {isDone && (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>

                      {/* Subreddit name */}
                      <span style={{ fontSize: 13, fontWeight: 600, flex: 1, color: isDone ? '#666' : '#ddd', textDecoration: isDone ? 'line-through' : 'none', fontFamily: 'monospace' }}>
                        {sub.name}
                      </span>

                      {/* Post badge */}
                      <span style={{
                        fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 4, flexShrink: 0,
                        background: `rgba(${hexToRgb(postColor)},0.12)`,
                        color: postColor,
                        border: `1px solid rgba(${hexToRgb(postColor)},0.25)`,
                      }}>
                        Post {postIndex + 1}
                      </span>

                      {/* Open subreddit */}
                      <a
                        href={sub.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '6px 12px', borderRadius: 6, border: '1px solid #2a2a2a',
                          fontSize: 12, fontWeight: 600, flexShrink: 0, textDecoration: 'none',
                          background: 'transparent', color: '#888',
                          display: 'flex', alignItems: 'center', gap: 5,
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                          <polyline points="15 3 21 3 21 9"/>
                          <line x1="10" y1="14" x2="21" y2="3"/>
                        </svg>
                        Open
                      </a>

                      {/* Copy Title */}
                      <button
                        onClick={() => copyText(titleKey, post.title)}
                        style={{
                          padding: '6px 14px', borderRadius: 6, border: `1px solid ${copiedKey === titleKey ? 'rgba(34,197,94,0.3)' : '#2a2a2a'}`,
                          fontSize: 12, fontWeight: 700, flexShrink: 0, cursor: 'pointer',
                          background: copiedKey === titleKey ? 'rgba(34,197,94,0.12)' : 'transparent',
                          color: copiedKey === titleKey ? '#22C55E' : '#aaa',
                          transition: 'all 0.15s',
                        }}
                      >
                        {copiedKey === titleKey ? '✓ Title' : 'Copy Title'}
                      </button>

                      {/* Copy Body */}
                      <button
                        onClick={() => copyText(bodyKey, post.body)}
                        style={{
                          padding: '6px 14px', borderRadius: 6, border: 'none',
                          fontSize: 12, fontWeight: 700, flexShrink: 0, cursor: 'pointer',
                          background: copiedKey === bodyKey ? 'rgba(34,197,94,0.15)' : '#FF4500',
                          color: copiedKey === bodyKey ? '#22C55E' : '#fff',
                          transition: 'all 0.15s',
                        }}
                      >
                        {copiedKey === bodyKey ? '✓ Copied' : 'Copy Body'}
                      </button>
                    </div>

                    {/* Post title preview */}
                    <div style={{ padding: '0 18px 14px', paddingLeft: 54 }}>
                      <div style={{ fontSize: 11, color: MUTED, fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {post.title}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {redditDone === SUBREDDITS.length && (
              <div style={{ marginTop: 20, padding: '16px 20px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 10, textAlign: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#22C55E' }}>✓ All 7 subreddits posted today!</span>
              </div>
            )}
          </>
        )}

        {/* ══════════════════════════ TELEGRAM ══════════════════════════════ */}
        {platform === 'telegram' && (
          <>
            {/* Session tabs + reset */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {([1, 2] as const).map(s => {
                  const isActive = tgSession === s
                  return (
                    <button
                      key={s}
                      onClick={() => setTgSession(s)}
                      style={{
                        padding: '8px 20px', borderRadius: 8,
                        border: `1px solid ${isActive ? '#229ED9' : BORDER}`,
                        background: isActive ? 'rgba(34,158,217,0.12)' : 'transparent',
                        color: isActive ? '#229ED9' : MUTED,
                        fontSize: 13, fontWeight: isActive ? 700 : 400,
                        cursor: 'pointer', transition: 'all 0.15s',
                      }}
                    >
                      Session {s}
                    </button>
                  )
                })}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13, color: MUTED }}>{tgDone} of {TELEGRAM_GROUPS.length} posted — Session {tgSession}</span>
                <button onClick={resetCurrent} style={{ fontSize: 12, color: '#EF4444', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 6, padding: '5px 12px', cursor: 'pointer' }}>
                  Reset Session
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div style={{ height: 4, background: '#1a1a1a', borderRadius: 99, marginBottom: 24, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${tgProgress}%`, background: tgProgress === 100 ? '#22C55E' : '#229ED9', borderRadius: 99, transition: 'width 0.3s' }} />
            </div>

            {/* Group list */}
            <div style={{ background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 18px', borderBottom: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>Telegram Groups</span>
                <span style={{ fontSize: 12, color: MUTED }}>Post twice daily — Session 1 &amp; Session 2 use different posts</span>
              </div>

              {TELEGRAM_GROUPS.map((group, i) => {
                const postIndex = (i + (tgSession === 2 ? 1 : 0)) % TELEGRAM_POSTS.length
                const postColor = POST_COLORS[postIndex]
                const checkKey  = `tg-s${tgSession}-${i}`
                const isDone    = checked.has(checkKey)
                const copyKey   = `tg-copy-${i}`
                const isCopied  = copiedKey === copyKey

                return (
                  <div
                    key={i}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 14,
                      padding: '13px 18px',
                      borderBottom: i < TELEGRAM_GROUPS.length - 1 ? `1px solid ${BORDER}` : 'none',
                      background: isDone ? 'rgba(34,197,94,0.04)' : 'transparent',
                      opacity: isDone ? 0.6 : 1,
                      transition: 'all 0.15s',
                    }}
                  >
                    <button
                      onClick={() => toggleCheck(checkKey)}
                      style={{
                        width: 22, height: 22, borderRadius: 5, flexShrink: 0,
                        border: `2px solid ${isDone ? '#22C55E' : '#333'}`,
                        background: isDone ? '#22C55E' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', transition: 'all 0.15s',
                      }}
                    >
                      {isDone && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#000" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>

                    <span style={{ fontSize: 13, fontWeight: 600, flex: 1, color: isDone ? '#666' : '#ddd', textDecoration: isDone ? 'line-through' : 'none' }}>
                      {group.name}
                    </span>

                    <span style={{
                      fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 4, flexShrink: 0,
                      background: `rgba(${hexToRgb(postColor)},0.12)`,
                      color: postColor,
                      border: `1px solid rgba(${hexToRgb(postColor)},0.25)`,
                    }}>
                      Post {postIndex + 1}
                    </span>

                    <a
                      href={group.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '6px 12px', borderRadius: 6, border: '1px solid #2a2a2a',
                        fontSize: 12, fontWeight: 600, flexShrink: 0, textDecoration: 'none',
                        background: 'transparent', color: '#888',
                        display: 'flex', alignItems: 'center', gap: 5,
                      }}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                        <polyline points="15 3 21 3 21 9"/>
                        <line x1="10" y1="14" x2="21" y2="3"/>
                      </svg>
                      Open
                    </a>

                    <button
                      onClick={() => copyText(copyKey, TELEGRAM_POSTS[postIndex])}
                      style={{
                        padding: '6px 14px', borderRadius: 6, border: 'none', cursor: 'pointer',
                        fontSize: 12, fontWeight: 700, flexShrink: 0,
                        background: isCopied ? 'rgba(34,197,94,0.15)' : '#229ED9',
                        color: isCopied ? '#22C55E' : '#fff',
                        transition: 'all 0.15s',
                      }}
                    >
                      {isCopied ? '✓ Copied' : 'Copy Post'}
                    </button>
                  </div>
                )
              })}
            </div>

            {tgDone === TELEGRAM_GROUPS.length && (
              <div style={{ marginTop: 20, padding: '16px 20px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)', borderRadius: 10, textAlign: 'center' }}>
                <span style={{ fontSize: 15, fontWeight: 700, color: '#22C55E' }}>✓ All {TELEGRAM_GROUPS.length} groups posted — Session {tgSession} complete!</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
