import { getSupabaseAdmin as getSupabase } from '@/lib/supabase'

const SEED: { concept_number: number; tone: string; format: string; template_text: string }[] = [
  // Concept 1 feed
  { concept_number:1,tone:'A',format:'feed',template_text:"my friend [NAME] just joined and she's genuinely so cute, go show her some love ♡\n[LINK]" },
  { concept_number:1,tone:'B',format:'feed',template_text:"omg my friend [NAME] just joined and i am so excited for her, please go show her some love ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:1,tone:'C',format:'feed',template_text:"my friend [NAME] just joined and honestly go follow her, she's so cute 🌸\n[LINK]" },
  { concept_number:1,tone:'D',format:'feed',template_text:"one of my favourite people just joined — [NAME] is so lovely, please go give her some love ☁️\n[LINK]" },
  { concept_number:1,tone:'E',format:'feed',template_text:"my friend [NAME] just joined, she's worth your time ☁️\n[LINK]" },
  // Concept 2 feed
  { concept_number:2,tone:'A',format:'feed',template_text:"i've been following [NAME] for the longest time and she's finally here, so happy for her ☁️\n[LINK]" },
  { concept_number:2,tone:'B',format:'feed',template_text:"i have been a fan of [NAME] for so long and she is finally here, i am literally so happy right now ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:2,tone:'C',format:'feed',template_text:"been a fan of [NAME] for ages and she's finally joined, go follow her 🌸\n[LINK]" },
  { concept_number:2,tone:'D',format:'feed',template_text:"i've admired [NAME] for such a long time and i'm just really happy she's here now, go show her some love ♡\n[LINK]" },
  { concept_number:2,tone:'E',format:'feed',template_text:"i don't share people very often but i've rated [NAME] for a long time, go check her out ☁️\n[LINK]" },
  // Concept 3 feed
  { concept_number:3,tone:'A',format:'feed',template_text:"met [NAME] at an event recently and she is honestly the sweetest person, you would really love her ♡\n[LINK]" },
  { concept_number:3,tone:'B',format:'feed',template_text:"okay i met [NAME] at an event and i genuinely haven't stopped thinking about how lovely she is since ⸜(｡˃ ᵕ ˂ )⸝ please go check her out\n[LINK]" },
  { concept_number:3,tone:'C',format:'feed',template_text:"met [NAME] at an event recently and yeah she's just really cool, go follow her 🌸\n[LINK]" },
  { concept_number:3,tone:'D',format:'feed',template_text:"i met [NAME] at an event a little while ago and she just stuck with me, she's such a good person, go show her some love ☁️\n[LINK]" },
  { concept_number:3,tone:'E',format:'feed',template_text:"i don't share people often but i met [NAME] recently and she genuinely impressed me ☁️\n[LINK]" },
  // Concept 4 feed
  { concept_number:4,tone:'A',format:'feed',template_text:"just go check out [NAME] okay, i really think you'd love her 🌸\n[LINK]" },
  { concept_number:4,tone:'B',format:'feed',template_text:"please just go check out [NAME], trust me you won't regret it ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:4,tone:'C',format:'feed',template_text:"just go follow [NAME], trust me on this one 🌸\n[LINK]" },
  { concept_number:4,tone:'D',format:'feed',template_text:"i just really think you'd love [NAME], go give her a look ☁️\n[LINK]" },
  { concept_number:4,tone:'E',format:'feed',template_text:"just check out [NAME], you'll understand once you do ☁️\n[LINK]" },
  // Concept 5 feed
  { concept_number:5,tone:'A',format:'feed',template_text:"[NAME] is probably going to be so embarrassed i posted this but i just had to share her ♡\n[LINK]" },
  { concept_number:5,tone:'B',format:'feed',template_text:"okay [NAME] is literally going to kill me for this but she is way too good not to share ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:5,tone:'C',format:'feed',template_text:"[NAME] told me not to post this but here we are 🌸 go follow her\n[LINK]" },
  { concept_number:5,tone:'D',format:'feed',template_text:"i know [NAME] would tell me not to but i just love her too much not to share ☁️\n[LINK]" },
  { concept_number:5,tone:'E',format:'feed',template_text:"[NAME] didn't ask me to post this but here we are ☁️\n[LINK]" },
  // Concept 6 feed
  { concept_number:6,tone:'A',format:'feed',template_text:"[NAME] is honestly one of the most genuine people i've come across on here, go give her some love ♡\n[LINK]" },
  { concept_number:6,tone:'B',format:'feed',template_text:"[NAME] is genuinely one of my favourite people on here and i just feel like everyone needs to know about her ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:6,tone:'C',format:'feed',template_text:"[NAME] is just genuinely really lovely, go follow her 🌸\n[LINK]" },
  { concept_number:6,tone:'D',format:'feed',template_text:"i don't say this lightly but [NAME] is one of the most genuine people i've met on here, she really deserves your support ☁️\n[LINK]" },
  { concept_number:6,tone:'E',format:'feed',template_text:"[NAME] is the real thing, genuinely ☁️\n[LINK]" },
  // Concept 7 feed
  { concept_number:7,tone:'A',format:'feed',template_text:"i love being part of this community and [NAME] is exactly why — please go show her some support 🌸\n[LINK]" },
  { concept_number:7,tone:'B',format:'feed',template_text:"the cosplay community is everything to me and [NAME] is such a big part of why i love it so much ⸜(｡˃ ᵕ ˂ )⸝ go show her some love\n[LINK]" },
  { concept_number:7,tone:'C',format:'feed',template_text:"love supporting people in this community and [NAME] is definitely one to watch 🌸\n[LINK]" },
  { concept_number:7,tone:'D',format:'feed',template_text:"giving back to this community means everything to me and [NAME] is someone i love supporting ☁️\n[LINK]" },
  { concept_number:7,tone:'E',format:'feed',template_text:"i always support people i believe in and [NAME] is one of them ☁️\n[LINK]" },
  // Concept 8 feed
  { concept_number:8,tone:'A',format:'feed',template_text:"i only recently came across [NAME] and honestly i'm so glad i did, go check her out ♡\n[LINK]" },
  { concept_number:8,tone:'B',format:'feed',template_text:"i only just discovered [NAME] recently and i am already such a big fan, please go check her out ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:8,tone:'C',format:'feed',template_text:"only just found [NAME] recently and yeah she's really good, go follow her 🌸\n[LINK]" },
  { concept_number:8,tone:'D',format:'feed',template_text:"i came across [NAME] not long ago and i'm so happy i did, she's so talented, go give her some love ☁️\n[LINK]" },
  { concept_number:8,tone:'E',format:'feed',template_text:"only recently came across [NAME] but she caught my attention straight away ☁️\n[LINK]" },
  // Concept 9 feed
  { concept_number:9,tone:'A',format:'feed',template_text:"[NAME] is honestly a reminder of everything i love about being part of this community ♡\n[LINK]" },
  { concept_number:9,tone:'B',format:'feed',template_text:"[NAME] is literally everything i love about this community wrapped into one person, please go check her out ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:9,tone:'C',format:'feed',template_text:"[NAME] is exactly why i love this community, go follow her 🌸\n[LINK]" },
  { concept_number:9,tone:'D',format:'feed',template_text:"every now and then someone reminds you why you love what you do and [NAME] is that person for me ☁️\n[LINK]" },
  { concept_number:9,tone:'E',format:'feed',template_text:"[NAME] is a reminder of why this community is worth being part of ☁️\n[LINK]" },
  // Concept 10 feed
  { concept_number:10,tone:'A',format:'feed',template_text:"just spoke to [NAME] recently and she is honestly the sweetest, please go show her some love ♡\n[LINK]" },
  { concept_number:10,tone:'B',format:'feed',template_text:"just had the best conversation with [NAME] recently and she is honestly the loveliest person, go check her out ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:10,tone:'C',format:'feed',template_text:"just spoke to [NAME] recently and yeah she's really sweet, go follow her 🌸\n[LINK]" },
  { concept_number:10,tone:'D',format:'feed',template_text:"i just spoke to [NAME] recently and she left such a good impression on me, go give her some love ☁️\n[LINK]" },
  { concept_number:10,tone:'E',format:'feed',template_text:"just spoke to [NAME] recently — she's genuinely lovely ☁️\n[LINK]" },
  // Concept 11 feed
  { concept_number:11,tone:'A',format:'feed',template_text:"i genuinely feel like [NAME] is going to be huge and i just want you to know about her before that happens ♡\n[LINK]" },
  { concept_number:11,tone:'B',format:'feed',template_text:"okay [NAME] is genuinely about to blow up and i need you to be ahead of it, go check her out now ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:11,tone:'C',format:'feed',template_text:"[NAME] is about to blow up and i'm just saying, go follow her now 🌸\n[LINK]" },
  { concept_number:11,tone:'D',format:'feed',template_text:"i have a feeling [NAME] is going to be really big soon and i just love sharing people before that happens ☁️\n[LINK]" },
  { concept_number:11,tone:'E',format:'feed',template_text:"[NAME] is one to watch, genuinely ☁️\n[LINK]" },
  // Concept 12 feed
  { concept_number:12,tone:'A',format:'feed',template_text:"i don't really know how to explain it but [NAME] just has something special, go check her out ♡\n[LINK]" },
  { concept_number:12,tone:'B',format:'feed',template_text:"[NAME] just has the most incredible energy and i genuinely can't explain it, you just have to go see for yourself ⸜(｡˃ ᵕ ˂ )⸝\n[LINK]" },
  { concept_number:12,tone:'C',format:'feed',template_text:"[NAME] is just a vibe honestly, go check her out 🌸\n[LINK]" },
  { concept_number:12,tone:'D',format:'feed',template_text:"some people just have something about them and [NAME] is one of those people, go give her some love ☁️\n[LINK]" },
  { concept_number:12,tone:'E',format:'feed',template_text:"[NAME] just has it, hard to explain ☁️\n[LINK]" },
  // DM captions
  { concept_number:1,tone:'A',format:'dm',template_text:"hii, my friend [NAME] just joined and i really wanted to share her with you 🥺 she's so sweet → [LINK]" },
  { concept_number:1,tone:'B',format:'dm',template_text:"hii okay so my friend [NAME] just joined and i genuinely cannot contain how excited i am for her, please go welcome her (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:1,tone:'C',format:'dm',template_text:"hey, my friend [NAME] just joined and i feel like you'd really love her ˙ᵕ˙ → [LINK]" },
  { concept_number:1,tone:'D',format:'dm',template_text:"hii, i just wanted to let you know my friend [NAME] joined recently, she's such a genuinely lovely person and i think you'd really like her ♡ → [LINK]" },
  { concept_number:1,tone:'E',format:'dm',template_text:"hey, just wanted to let you know [NAME] just joined — i think you'd like her ♡ → [LINK]" },
  { concept_number:2,tone:'A',format:'dm',template_text:"hey, dropping in because [NAME] is someone i've genuinely loved for ages and she's finally on here ☁️ → [LINK]" },
  { concept_number:2,tone:'B',format:'dm',template_text:"hii okay [NAME] has been one of my absolute favourites for the longest time and she is finally on here, please go show her some love (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:2,tone:'C',format:'dm',template_text:"hey, [NAME] is someone i've loved for ages and she's finally here, think you'd like her ˙ᵕ˙ → [LINK]" },
  { concept_number:2,tone:'D',format:'dm',template_text:"hii, i've been a fan of [NAME] for so long and she's finally joined — she really deserves all the support, i think you'd love her ☁️ → [LINK]" },
  { concept_number:2,tone:'E',format:'dm',template_text:"hey, i've genuinely rated [NAME] for a while now and she's finally on here — worth checking out ♡ → [LINK]" },
  { concept_number:3,tone:'A',format:'dm',template_text:"hii, i met [NAME] at an event not long ago and she is just the loveliest, i really think you'd love her 🥺 → [LINK]" },
  { concept_number:3,tone:'B',format:'dm',template_text:"hii okay so i met [NAME] at an event recently and she is just the most wonderful person, i had to share her with you (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:3,tone:'C',format:'dm',template_text:"hey, met [NAME] at an event not long ago and honestly she's just great, think you'd like her ˙ᵕ˙ → [LINK]" },
  { concept_number:3,tone:'D',format:'dm',template_text:"hii, i wanted to share [NAME] with you — i met her at an event recently and she is just so genuine, i have a feeling you'd really like her ♡ → [LINK]" },
  { concept_number:3,tone:'E',format:'dm',template_text:"hey, met [NAME] not long ago — she's the real deal, worth checking out ♡ → [LINK]" },
  { concept_number:4,tone:'A',format:'dm',template_text:"hii, just wanted to share [NAME] with you — no big reason, i just think you'd really like her 🥺 → [LINK]" },
  { concept_number:4,tone:'B',format:'dm',template_text:"hii, okay just go check out [NAME] please, i promise you'll love her (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:4,tone:'C',format:'dm',template_text:"hey, just go check out [NAME] — trust me ˙ᵕ˙ → [LINK]" },
  { concept_number:4,tone:'D',format:'dm',template_text:"hii, just wanted to share [NAME] with you — something tells me you'd really like her ♡ → [LINK]" },
  { concept_number:4,tone:'E',format:'dm',template_text:"hey, go check out [NAME] — genuinely think she's your type ♡ → [LINK]" },
  { concept_number:5,tone:'A',format:'dm',template_text:"hii, [NAME] told me not to share this but i really couldn't help it, i think you'd love her 🥺 → [LINK]" },
  { concept_number:5,tone:'B',format:'dm',template_text:"hii okay [NAME] is going to be so mad at me but i just had to share her because she is honestly incredible (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:5,tone:'C',format:'dm',template_text:"hey, [NAME] is going to kill me but i'm sharing her anyway because she's too good ˙ᵕ˙ → [LINK]" },
  { concept_number:5,tone:'D',format:'dm',template_text:"hii, [NAME] would probably be so shy about this but i just really wanted you to know about her ♡ → [LINK]" },
  { concept_number:5,tone:'E',format:'dm',template_text:"hey, [NAME] didn't ask for this but i'm sharing her anyway — go check her out ♡ → [LINK]" },
  { concept_number:6,tone:'A',format:'dm',template_text:"hii, [NAME] is honestly one of the loveliest people on here and i just wanted to put you onto her 🥺 → [LINK]" },
  { concept_number:6,tone:'B',format:'dm',template_text:"hii, i just really feel like you need to know about [NAME] because she is honestly the most genuine person (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:6,tone:'C',format:'dm',template_text:"hey, [NAME] is just really genuine and i think you'd like her ˙ᵕ˙ → [LINK]" },
  { concept_number:6,tone:'D',format:'dm',template_text:"hii, i just wanted to share [NAME] with you because she's so genuine and kind, i really think you'd love her ♡ → [LINK]" },
  { concept_number:6,tone:'E',format:'dm',template_text:"hey, [NAME] is just genuinely good — worth your time ♡ → [LINK]" },
  { concept_number:7,tone:'A',format:'dm',template_text:"hii, one of my favourite things is supporting people in this community and [NAME] is someone i really believe in 🥺 → [LINK]" },
  { concept_number:7,tone:'B',format:'dm',template_text:"hii, i love supporting people in this community and [NAME] is someone i genuinely want to see win, please go check her out (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:7,tone:'C',format:'dm',template_text:"hey, i'm always rooting for people in this community and [NAME] is one of them, go check her out ˙ᵕ˙ → [LINK]" },
  { concept_number:7,tone:'D',format:'dm',template_text:"hii, i always try to support the people around me in this community and [NAME] is someone i really want you to know about ♡ → [LINK]" },
  { concept_number:7,tone:'E',format:'dm',template_text:"hey, i try to support people i genuinely rate in this community — [NAME] is one of those people ♡ → [LINK]" },
  { concept_number:8,tone:'A',format:'dm',template_text:"hii, i came across [NAME] recently and i genuinely haven't stopped thinking about how lovely her content is 🥺 → [LINK]" },
  { concept_number:8,tone:'B',format:'dm',template_text:"hii okay i came across [NAME] not long ago and i am already obsessed, please go check her out (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:8,tone:'C',format:'dm',template_text:"hey, just came across [NAME] recently and honestly she's really worth checking out ˙ᵕ˙ → [LINK]" },
  { concept_number:8,tone:'D',format:'dm',template_text:"hii, i discovered [NAME] recently and she just really stuck with me — i think you'd feel the same ♡ → [LINK]" },
  { concept_number:8,tone:'E',format:'dm',template_text:"hey, came across [NAME] not long ago — she stood out immediately, worth a look ♡ → [LINK]" },
  { concept_number:9,tone:'A',format:'dm',template_text:"hii, [NAME] just really reminds me of why i fell in love with this community in the first place, i think you'd feel the same 🥺 → [LINK]" },
  { concept_number:9,tone:'B',format:'dm',template_text:"hii, [NAME] just genuinely reminds me of everything i love about being in this space, she is so special (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:9,tone:'C',format:'dm',template_text:"hey, [NAME] is just one of those people that reminds you why this community is so good ˙ᵕ˙ → [LINK]" },
  { concept_number:9,tone:'D',format:'dm',template_text:"hii, [NAME] just really reminds me of why i love being part of this community — she's so genuine, i think you'd love her ♡ → [LINK]" },
  { concept_number:9,tone:'E',format:'dm',template_text:"hey, [NAME] reminds me of what i love about this space — genuinely worth checking out ♡ → [LINK]" },
  { concept_number:10,tone:'A',format:'dm',template_text:"hii, i just had the loveliest conversation with [NAME] recently and i just knew i had to share her with you 🥺 → [LINK]" },
  { concept_number:10,tone:'B',format:'dm',template_text:"hii, i literally just spoke to [NAME] and she is so lovely, i had to share her immediately (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:10,tone:'C',format:'dm',template_text:"hey, just spoke to [NAME] not long ago and she's just really lovely, think you'd like her ˙ᵕ˙ → [LINK]" },
  { concept_number:10,tone:'D',format:'dm',template_text:"hii, i spoke to [NAME] not long ago and she is just so warm and genuine, i really think you'd love her ♡ → [LINK]" },
  { concept_number:10,tone:'E',format:'dm',template_text:"hey, just spoke to [NAME] not long ago — really genuine person, worth checking out ♡ → [LINK]" },
  { concept_number:11,tone:'A',format:'dm',template_text:"hii, i really feel like [NAME] is about to have a moment and i just wanted to share her with you before everyone else does 🥺 → [LINK]" },
  { concept_number:11,tone:'B',format:'dm',template_text:"hii, [NAME] is about to be everywhere and i want you to already know about her before that happens (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:11,tone:'C',format:'dm',template_text:"hey, [NAME] is lowkey about to blow up — just putting you onto her early ˙ᵕ˙ → [LINK]" },
  { concept_number:11,tone:'D',format:'dm',template_text:"hii, i genuinely think [NAME] is about to have a really big moment and i just wanted to share her with you first ♡ → [LINK]" },
  { concept_number:11,tone:'E',format:'dm',template_text:"hey, keep an eye on [NAME] — she's going places ♡ → [LINK]" },
  { concept_number:12,tone:'A',format:'dm',template_text:"hii, [NAME] is just one of those people that's really hard to explain but you just get it when you see her 🥺 → [LINK]" },
  { concept_number:12,tone:'B',format:'dm',template_text:"hii, [NAME] is just a vibe honestly, i can't really explain it but i think you'd just get it (ɔ◔‿◔)ɔ ♥ → [LINK]" },
  { concept_number:12,tone:'C',format:'dm',template_text:"hey, [NAME] is just a vibe — can't really explain it, just go see ˙ᵕ˙ → [LINK]" },
  { concept_number:12,tone:'D',format:'dm',template_text:"hii, [NAME] is just one of those people you come across and immediately feel drawn to, i think you'd feel the same ♡ → [LINK]" },
  { concept_number:12,tone:'E',format:'dm',template_text:"hey, [NAME] just has something about her — go see for yourself ♡ → [LINK]" },
]

export async function GET() {
  const sb = getSupabase()
  const { data, error } = await sb.from('promotions_captions').select('*').order('concept_number').order('tone').order('format')
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json(data ?? [])
}

export async function POST() {
  const sb = getSupabase()
  const { count } = await sb.from('promotions_captions').select('*', { count: 'exact', head: true })
  if ((count ?? 0) > 0) return Response.json({ ok: true, skipped: true })
  const { error } = await sb.from('promotions_captions').insert(SEED)
  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true, seeded: SEED.length })
}
