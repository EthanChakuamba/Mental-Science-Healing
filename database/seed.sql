-- ============================================================================
-- Mucusless & Mental Science Healing App - seed data
-- Idempotent: safe to re-run (ON CONFLICT DO NOTHING everywhere).
--
-- IMPORTANT: user passwords are seeded with a sentinel hash. The backend
-- command `npm run db:init` (backend/src/scripts/initDb.js) replaces the
-- sentinel with real scrypt hashes. Always seed via `npm run db:init`.
--
-- Seeded logins (after npm run db:init):
--   admin@mucusless.app    / Healer#2026    (role: admin  - Admin Portal)
--   healer@mucusless.app   / Healer#2026    (role: healer - Admin Portal)
--   demo@mucusless.app     / Demo#2026      (user, Herb Buyer tier, 14d vitality history)
--   premium@mucusless.app  / Premium#2026   (user, Inner Circle premium)
--   gentle@mucusless.app   / Gentle#2026    (user, Gentle Nourishment Mode)
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- USERS (fixed UUIDs so related seed rows can reference them)
-- ----------------------------------------------------------------------------
INSERT INTO users (id, name, email, password_hash, phone, age, height_cm, starting_weight_kg,
                   current_weight_kg, access_tier, tier_expiry_date, protocol_level, is_gentle_mode, role)
VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Tendai Healer', 'admin@mucusless.app',   '!SETPASSWORD!INITDB!', '+263771000001', 41, 175, NULL, NULL, 'premium',    now() + interval '365 days', 3, FALSE, 'admin'),
  ('a0000000-0000-4000-8000-000000000002', 'Sekuru Wellness', 'healer@mucusless.app', '!SETPASSWORD!INITDB!', '+263771000002', 55, 170, NULL, NULL, 'premium',    now() + interval '365 days', 3, FALSE, 'healer'),
  ('a0000000-0000-4000-8000-000000000003', 'Demo Explorer',  'demo@mucusless.app',   '!SETPASSWORD!INITDB!', '+263772000003', 34, 172, 78.0, 75.4, 'herb_buyer', now() + interval '21 days', 2, FALSE, 'user'),
  ('a0000000-0000-4000-8000-000000000004', 'Sara Premium',   'premium@mucusless.app','!SETPASSWORD!INITDB!', '+263772000004', 29, 165, 62.0, 60.5, 'premium',    now() + interval '30 days', 3, FALSE, 'user'),
  ('a0000000-0000-4000-8000-000000000005', 'Gentle Naledi',  'gentle@mucusless.app', '!SETPASSWORD!INITDB!', '+263772000005', 38, 160, 70.0, 70.0, 'herb_buyer', now() + interval '30 days', NULL, TRUE, 'user'),
  ('a0000000-0000-4000-8000-000000000006', 'Kudzai Paid',    'paid1@mucusless.app',  '!SETPASSWORD!INITDB!', '+263772000006', 45, 178, 88.0, 86.0, 'premium',    now() + interval '10 days', 2, FALSE, 'user'),
  ('a0000000-0000-4000-8000-000000000007', 'Rudo Lapsed',    'paid2@mucusless.app',  '!SETPASSWORD!INITDB!', '+263772000007', 31, 163, 58.0, 58.0, 'premium',    now() - interval '5 days', 1, FALSE, 'user')
ON CONFLICT (email) DO NOTHING;

INSERT INTO user_health_flags (user_id, is_pregnant, is_breastfeeding, has_bp_issue, has_diabetes,
                               has_kidney_liver_issue, on_medication, eating_disorder_history)
VALUES
  ('a0000000-0000-4000-8000-000000000003', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE),
  ('a0000000-0000-4000-8000-000000000004', FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE),
  ('a0000000-0000-4000-8000-000000000005', FALSE, FALSE, FALSE, FALSE, FALSE, TRUE,  FALSE),
  ('a0000000-0000-4000-8000-000000000006', FALSE, FALSE, TRUE,  FALSE, FALSE, TRUE,  FALSE)
ON CONFLICT (user_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- HERBS (traditional-use profiles; every profile carries a medical disclaimer)
-- ----------------------------------------------------------------------------
INSERT INTO herbs (id, lookup_code, common_name, botanical_name, category, description, benefits,
                   prep_instructions, dosage, contraindication_tags, is_purgative, required_tier)
VALUES
  ('b0000000-0000-4000-8000-000000000001', 'HERB-MUF-001', 'Mufandichimuka (Resurrection Plant)', 'Myrothamnus flabellifolius', 'morning_tea',
   $h$The famous "resurrection plant" of Southern Africa. The dried brown leaves unfold and turn green again when placed in water - a living picture of what this path asks of you: revive with water, and life returns. Traditionally taken as a morning infusion in Zimbabwe.$h$,
   $h$Traditionally used to support clear breathing, gentle morning energy and hydration. Contains natural flavonoids and tannins. Framed in this app as the morning alignment tea for the Daily Rhythm.$h$,
   $h$1. Rinse 2 g (about 1 teaspoon) of the dried plant briefly in cool water.
2. Watch the leaves unfold - this is part of the ritual.
3. Pour 250 ml hot (not boiling, about 80 C) water over the leaves.
4. Cover and steep for 10 minutes; the water turns a soft amber-green.
5. Sip slowly and mindfully before sunrise work, with no food added.$h$,
   $h$1 cup (250 ml) each morning during the Morning Alignment window. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY['avoid_if_pregnant']::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000002', 'HERB-ZUM-002', 'Zumbani (Fever Tea)', 'Lippia javanica', 'morning_tea',
   $h$Aromatic lemon-scented shrub used across Zimbabwe and Southern Africa as a everyday household tea. One of the most accessible cleansing herbs in the region.$h$,
   $h$Traditionally taken to ease congestion, settle the stomach and support the body through seasonal colds. A warming, caffeine-free alternative morning tea.$h$,
   $h$1. Use 2 g (1 teaspoon) dried leaves, or 3-4 fresh sprigs.
2. Pour 250 ml boiling water over the leaves and cover.
3. Steep 7-10 minutes; strain.
4. Optional: add a slice of lemon. Do not sweeten during cleansing weeks.$h$,
   $h$1 cup, up to 2 cups per day. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY['avoid_if_pregnant']::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000003', 'HERB-DAN-003', 'Dandelion Leaf', 'Taraxacum officinale', 'salad_green',
   $h$Bitter leaf green, the classic evening salad base of the mucusless tradition. Every part of this plant has been used in European and African kitchen-gardens for generations.$h$,
   $h$Traditionally used to support digestion and the body''s natural elimination. Bitter greens prompt the flow of saliva and bile - the "sweep" of the evening salad.$h$,
   $h$Evening salad pairing:
1. Wash a generous handful of young dandelion leaves thoroughly.
2. Toss with watercress, sliced cucumber and celery.
3. Dress only with cold-pressed olive oil and fresh lemon juice - no salt.
4. Chew slowly; aim to finish the whole salad before 7:00 PM.$h$,
   $h$1-2 generous handfuls as part of the evening starchless salad, 4-5 evenings per week. Avoid with known bile duct obstruction or dandelion allergy. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY['avoid_if_kidney_liver']::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000004', 'HERB-PEP-004', 'Peppermint', 'Mentha x piperita', 'evening_herb',
   $h$Cooling, calming mint for the evening window. The gentlest bridge herb for people moving away from after-dinner sweets.$h$,
   $h$Traditionally taken to settle the stomach and quiet the mind after the evening salad. Its aroma marks the transition from eating to overnight cellular renewal.$h$,
   $h$1. Use 1 teaspoon dried peppermint leaf (or 5 fresh leaves) per 250 ml hot water.
2. Steep covered for 5-7 minutes; strain.
3. Take in the early evening, at least 30 minutes after the salad.$h$,
   $h$1 cup in the evening window. Discontinue if it worsens reflux. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY[]::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000005', 'HERB-MUL-005', 'Mullein', 'Verbascum thapsus', 'evening_herb',
   $h$The great traditional lung herb, with soft felt-like leaves. Used across continents for respiratory comfort - a fitting ally on a path whose goal is clearer airways and less mucus.$h$,
   $h$Traditionally used to soothe irritated airways and support easy breathing. Often taken in the evening while practising slow breathing in the Overnight window.$h$,
   $h$1. Use 1-2 teaspoons dried mullein leaf per 250 ml hot water.
2. Steep 10 minutes, then strain through a fine tea strainer (the tiny leaf hairs can tickle the throat if not strained well).
3. Sip warm in the last hour before the evening window closes.$h$,
   $h$1 cup in the evening, up to 2 cups daily. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY[]::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000006', 'HERB-GIN-006', 'Ginger Root', 'Zingiber officinale', 'nutritional',
   $h$Warming digestive rhizome used from Harare kitchens to Himalayan ones. In this program it supports the transition away from heavy cooked breakfasts.$h$,
   $h$Traditionally used to warm the digestion, ease nausea and support circulation during the early days of dietary transition.$h$,
   $h$1. Slice 3-4 thin rounds of fresh ginger into 250 ml hot water.
2. Steep 8 minutes; strain.
3. Take mid-morning during the Midday Fruit window if you feel heavy or cold.$h$,
   $h$1 cup as needed, up to 2 cups daily. Note: ginger can interact with blood-thinning medication. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY['avoid_if_medicated']::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000007', 'HERB-CHA-007', 'Chamomile', 'Matricaria chamomilla', 'evening_herb',
   $h$The evening stillness flower. Small daisy-like blossoms that release a honey-apple scent - the signature close of a rhythm day.$h$,
   $h$Traditionally taken to calm the nervous system and prepare for deep sleep, when overnight cellular renewal does its quiet work.$h$,
   $h$1. Use 1 heaped teaspoon dried flowers per 250 ml hot water.
2. Cover and steep 5-8 minutes; strain.
3. Drink 60-90 minutes before sleep, screens off.$h$,
   $h$1 cup in the evening. Avoid in medicinal (concentrated) amounts during pregnancy. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY['avoid_if_pregnant']::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000008', 'HERB-SEN-008', 'Senna Leaf', 'Senna alexandrina', 'purgative',
   $h$A potent traditional purgative. This app deliberately hides senna from users in Gentle Nourishment Mode and from anyone with a positive safety flag - it is included for experienced Tier 3 users only, never as a daily tool.$h$,
   $h$Traditionally used as a short-course laxative. Ehret-era practitioners overused such herbs; this program does not. Food, water and patience do the daily work.$h$,
   $h$1. Use 1 g (half teaspoon) dried leaf per 250 ml hot water.
2. Steep 10 minutes; strain.
3. At most 3 consecutive evenings, then a full break of 2 weeks. Never during pregnancy, kidney or liver conditions, or while on prescription medication.$h$,
   $h$MAXIMUM 1 cup on 3 consecutive evenings, twice a year. This is a short-course herb, not a rhythm tea. Not medical advice; consult a healthcare professional before any use.$h$,
   ARRAY['avoid_if_pregnant', 'avoid_if_kidney_liver', 'avoid_if_medicated']::text[], TRUE, 'premium'),

  ('b0000000-0000-4000-8000-000000000009', 'HERB-WAT-009', 'Watercress', 'Nasturtium officinale', 'salad_green',
   $h$Peppery aquatic green, one of the most nutrient-dense salad leaves available. Grows along clean streams across Southern Africa.$h$,
   $h$Rich in vitamin K, vitamin C and natural sulphur compounds. Traditionally valued as a "spring blood-cleansing" green.$h$,
   $h$Evening salad pairing:
1. Source watercress from clean running water or trusted growers only.
2. Rinse well in cool water.
3. Mix equal parts watercress, lettuce and cucumber.
4. Lemon-and-oil dressing only; finish before 7:00 PM.$h$,
   $h$1-2 handfuls in the evening salad. Avoid raw watercress from unverified water sources. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY[]::text[], FALSE, 'herb_buyer'),

  ('b0000000-0000-4000-8000-000000000010', 'HERB-MOR-010', 'Moringa Leaf', 'Moringa oleifera', 'nutritional',
   $h$The "drumstick tree" leaf - a nutritional anchor for Gentle Nourishment Mode, where the goal is rebuilding while cleansing.$h$,
   $h$Traditionally used as a nourishing green for convalescence and low-energy seasons. Dried moringa powder carries iron, calcium and complete plant protein.$h$,
   $h$Gentle Nourishment Mode preparation:
1. Stir 1/2 teaspoon moringa leaf powder into 250 ml warm water or ripe banana mash.
2. Take once daily, mid-morning.
3. Do not boil - gentle warmth keeps the nutrients intact.$h$,
   $h$1/2 teaspoon powder daily. Avoid concentrated doses during pregnancy. Not medical advice; consult a healthcare professional before regular use.$h$,
   ARRAY['avoid_if_pregnant']::text[], FALSE, 'free'),

  ('b0000000-0000-4000-8000-000000000011', 'HERB-LIC-011', 'Licorice Root', 'Glycyrrhiza glabra', 'general',
   $h$Sweet soothing root for tired digestion. Included in the dispensary with a hard safety wall: genuine licorice raises blood pressure, so it never reaches users with a blood-pressure flag.$h$,
   $h$Traditionally used to soothe the stomach lining and calm irritated tissues. Deglycyrrhizinated (DGL) forms are gentler; whole-root tea is the strong form.$h$,
   $h$1. Simmer (do not boil) 1 g dried root in 250 ml water for 10 minutes.
2. Strain and take warm, after the evening salad.
3. Maximum 2 weeks continuous use, then a break of 4 weeks.$h$,
   $h$1 cup, max 2 weeks continuous. NEVER with high blood pressure, pregnancy, kidney or liver conditions. Not medical advice; consult a healthcare professional before use.$h$,
   ARRAY['avoid_if_hypertension', 'avoid_if_pregnant']::text[], FALSE, 'premium')
ON CONFLICT (lookup_code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- QR VOUCHERS
-- ----------------------------------------------------------------------------
INSERT INTO qr_vouchers (id, code, herb_id, unlock_days, batch_label, is_redeemed, redeemed_by_user_id, redeemed_at)
VALUES
  ('c1000000-0000-4000-8000-000000000001', 'HERB-2026-FREE',   NULL, 14, 'launch-free',  FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000002', 'HERB-2026-MUF-30', 'b0000000-0000-4000-8000-000000000001', 30, 'launch-herb', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000003', 'HERB-2026-ZUM-30', 'b0000000-0000-4000-8000-000000000002', 30, 'launch-herb', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000004', 'HERB-2026-A7K2QM', NULL, 30, 'LAUNCH-2026', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000005', 'HERB-2026-K9X4RT', NULL, 30, 'LAUNCH-2026', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000006', 'HERB-2026-P3N8WD', NULL, 30, 'LAUNCH-2026', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000007', 'HERB-2026-T5C1YH', NULL, 30, 'LAUNCH-2026', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000008', 'HERB-2026-V8M2BL', NULL, 30, 'LAUNCH-2026', FALSE, NULL, NULL),
  ('c1000000-0000-4000-8000-000000000009', 'HERB-2026-R1D9EM', 'b0000000-0000-4000-8000-000000000001', 30, 'LAUNCH-2026', TRUE, 'a0000000-0000-4000-8000-000000000003', now() - interval '9 days')
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- VITALITY HISTORY for demo user (generated by scripts/gen_vitality_seed.py)
-- ----------------------------------------------------------------------------
INSERT INTO vitality_logs (user_id, date, weight_kg, bmi, bloating_score, fog_score, mucus_score,
  bmi_obstruction, daily_obstruction, calculated_vitality)
SELECT 'a0000000-0000-4000-8000-000000000003', d, w, b, bl, f, m, ob, da, v
FROM (VALUES
  (CURRENT_DATE - 13, 78.0, 26.37, 7, 6, 7, 7.18, 20, 72.82),
  (CURRENT_DATE - 12, 77.7, 26.26, 7, 6, 6, 6.90, 19, 74.10),
  (CURRENT_DATE - 11, 77.5, 26.20, 6, 5, 6, 6.75, 17, 76.25),
  (CURRENT_DATE - 10, 77.3, 26.13, 6, 5, 5, 6.57, 16, 77.43),
  (CURRENT_DATE - 9,  77.0, 26.03, 5, 4, 5, 6.33, 14, 79.67),
  (CURRENT_DATE - 8,  76.8, 25.96, 5, 4, 4, 6.15, 13, 80.85),
  (CURRENT_DATE - 7,  76.6, 25.89, 4, 4, 4, 5.98, 12, 82.02),
  (CURRENT_DATE - 6,  76.4, 25.82, 4, 3, 3, 5.80, 10, 84.20),
  (CURRENT_DATE - 5,  76.2, 25.76, 4, 3, 3, 5.65, 10, 84.35),
  (CURRENT_DATE - 4,  76.0, 25.69, 3, 3, 3, 5.48,  9, 85.52),
  (CURRENT_DATE - 3,  75.8, 25.62, 3, 2, 3, 5.30,  8, 86.70),
  (CURRENT_DATE - 2,  75.6, 25.55, 3, 2, 2, 5.13,  7, 87.87),
  (CURRENT_DATE - 1,  75.5, 25.52, 2, 2, 2, 5.05,  6, 88.95),
  (CURRENT_DATE,      75.4, 25.49, 2, 2, 2, 4.97,  6, 89.03)
) AS seed(d, w, b, bl, f, m, ob, da, v)
ON CONFLICT (user_id, date) DO NOTHING;

INSERT INTO milestone_unlocks (user_id, milestone_key, vitality_at, unlocked_at)
VALUES
  ('a0000000-0000-4000-8000-000000000003', 'loosening',  72.82, now() - interval '13 days'),
  ('a0000000-0000-4000-8000-000000000003', 'sweeping',   82.02, now() - interval '7 days'),
  ('a0000000-0000-4000-8000-000000000003', 'lightening', 85.52, now() - interval '4 days')
ON CONFLICT (user_id, milestone_key) DO NOTHING;

INSERT INTO hydration_logs (user_id, date, cups)
VALUES ('a0000000-0000-4000-8000-000000000003', CURRENT_DATE, 3)
ON CONFLICT (user_id, date) DO NOTHING;

INSERT INTO rhythm_action_logs (user_id, action, local_date)
VALUES ('a0000000-0000-4000-8000-000000000003', 'morning_tea', CURRENT_DATE)
ON CONFLICT (user_id, local_date, action) DO NOTHING;

-- ----------------------------------------------------------------------------
-- AUDIO STUDIO (MP3 files are uploaded via the Admin Portal, or drop files
-- named below into backend/uploads/audio/ to make these playable instantly)
-- ----------------------------------------------------------------------------
INSERT INTO audio_lessons (id, title, category, duration_sec, audio_url, cover_url, transcript, required_tier, sort_order)
VALUES
  ('c0000000-0000-4000-8000-000000000001', 'Morning Alignment', 'morning_alignment', 300, '/media/audio/morning-alignment.mp3', NULL,
   $t$Welcome to the morning of your alignment.

Sit or stand comfortably. Let your spine rise, as if a golden thread is lifting the crown of your head toward the morning light. Soften your shoulders. Unclench your jaw.

Take a slow breath in through your nose... and let it go through soft lips. Again. Breathe in the new day... release what yesterday left behind.

Bring your attention to your body. It has already done remarkable work tonight: while you slept, your body has been quietly clearing, repairing, renewing. You do not have to force this. Your only task this morning is to stop getting in the way.

Feel the air entering you - cool, clean, patient. This same patience lives in your cells. Healing is not a battle. It is a removal of obstacles, gently, one morning at a time.

Now set one intention for today. Not a demand. A direction. Perhaps: today I choose water before worry. Today I choose the simple meal. Today I walk lighter.

Repeat it silently three times, letting it settle like a seed in soft soil.

The day will bring its noise. That is fine. Underneath the noise, this quiet alignment continues - in your breath, in your choices, in the space you leave between meals.

When you are ready, take one deeper breath in... and let it out with a soft sigh. Carry this stillness into your first glass of water. Your alignment has begun. Walk gently today.$t$,
   'free', 1),

  ('c0000000-0000-4000-8000-000000000002', 'Emotional Clearing & Forgiveness (Ho''oponopono)', 'emotional_clearing', 600, '/media/audio/emotional-clearing.mp3', NULL,
   $t$Find a comfortable seat. Rest your hands loosely in your lap. Close your eyes if that feels safe.

The body and the mind are one ecology. Old grievances, like heavy meals, sit inside us and obstruct. Today we practice the Hawaiian art of Ho''oponopono - to make right, to release.

Begin with your breath. In through the nose... out through the mouth, long and slow. With each exhale, imagine setting down one small stone you have been carrying.

Now, bring to mind a person or a moment that still stings. Not the heaviest one - a medium stone. See them gently, as if from a slight distance.

We will offer four phrases. There is no need to believe them perfectly. Repetition is the medicine.

I''m sorry. ... Say it slowly, to the situation, to yourself, to the part of you that reacted the only way it knew how. I''m sorry.

Please forgive me. ... Not asking permission to be worthy. Simply opening the clenched hand. Please forgive me.

Thank you. ... For the lesson this pain carried. For the strength you found because of it. Thank you.

I love you. ... To that person, to your younger self, to life itself. I love you.

Continue cycling the four phrases at your own rhythm, like waves on a shore: sorry... forgive me... thank you... I love you.

If tears come, let them - water moves what words cannot. If nothing comes, that is also fine; release often happens quietly.

Now bring the phrases toward yourself. Say them inwardly: I''m sorry. Please forgive me. Thank you. I love you. The body hears everything you say about it. Speak to it kindly.

Notice your chest. Has anything loosened? Even five percent lighter is real healing.

To finish, take three full breaths. With the last exhale, mentally place the stone into a flowing river and watch it go downstream, smaller and smaller until it is gone.

The river carries it now. You carry the river - the capacity to release - everywhere you go. When you open your eyes, move slowly. You are lighter than you were ten minutes ago. This practice may be repeated whenever the stones return.$t$,
   'premium', 2),

  ('c0000000-0000-4000-8000-000000000003', 'Evening Stillness & Sleep', 'evening_sleep', 600, '/media/audio/evening-stillness.mp3', NULL,
   $t$Lie down. Let the bed hold your full weight - you do not need to hold yourself anymore.

This night is your body''s workshop. While you rest, the quiet labour of renewal continues: tissues repaired, the mind tidied, obstruction softened. Your work is done for today. The work of rest begins.

Take one slow breath in... and a long, falling exhale.

Bring your attention to your feet. Let them grow heavy... heavy as river stones settling into sand. They are finished for today.

Your calves... heavy and warm. Your knees, soft. Your thighs sinking, releasing the day''s walking and the day''s standing.

Your belly rises and falls without your help. Let it. Digestion - if the evening salad was light - is already finishing. Nothing more is asked of it tonight.

Your chest... each breath a little slower, a little deeper. Your shoulders, melting away from your ears. Your arms, heavy from the shoulder down to the fingertips.

Your neck and jaw... soft. The tongue rests. The muscles around your eyes smooth like still water.

Now, gently, through your mind, walk back through this day - not to judge it, only to thank it. One moment you are grateful for. That is enough. Gratitude is the last taste of the day, and the sweetest.

If thoughts of tomorrow arrive, imagine placing them in a small wooden boat and letting it drift downstream. You will find everything you need in the morning. Tonight needs nothing from you.

Silently, slowly, repeat: I have done enough. I am enough. My body knows how to heal while I sleep.

Let the breath become so natural you no longer follow it. Follow the heaviness instead - down, down, like sinking into warm water, deeper and softer.

Sleep is the deepest cleansing. Allow it. Allow it.

Rest now.$t$,
   'premium', 3),

  ('c0000000-0000-4000-8000-000000000004', 'Mental Science Teaching: Thought as Soil', 'mental_science', 420, '/media/audio/thought-as-soil.mp3', NULL,
   $t$Today''s lesson is short and practical: treat your thoughts as soil.

In mental science, we do not fight thoughts; we cultivate them. A farmer does not argue with weeds. He changes the condition of the soil, and the weeds simply lose their footing.

So it is with the mind. The thought "I always fail at diets" is a weed. You cannot pull it out by force - willpower alone tires by evening. But you can change the soil it grows in.

The soil of the mind is made of three things: what you repeatedly say to yourself, what you repeatedly look at, and what you repeatedly do when uncomfortable.

First, speech. The body listens to every sentence. Speak of your path in present, gentle terms: not "I am trying to quit bread", but "I am learning to love fruit". Same facts - different soil.

Second, attention. Whatever you feed with attention grows. Feed the story of your worst day and it multiplies. Feed this morning''s clean glass of water and that multiplies instead. Choose your witnesses.

Third, discomfort. Every craving, every restless evening is a seed moment. In that moment you do one small mental science act: you breathe once, fully, and name what is true: "This is a wave. Waves pass." The wave passes; the watcher remains.

Here is the secret the old teachers kept repeating: you are not your thoughts. You are the gardener who notices them. A gardener does not become the weeds. He observes, and chooses what to water.

Practice for this week: twice a day, morning and evening, ask one question - "What am I cultivating right now?" Then water one true thing: a clean meal, a slow walk, a kind sentence toward your body.

Thoughts are soil. You are the gardener. Cultivate deliberately, and the harvest - clarity, lightness, aligned vitality - comes not by force, but by season. Walk on, gardener.$t$,
   'premium', 4)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- WRITTEN LESSONS: 3 free introductions to Ehret''s philosophy
-- ----------------------------------------------------------------------------
INSERT INTO written_lessons (id, title, slug, summary, body, required_tier, sort_order)
VALUES
  ('d0000000-0000-4000-8000-000000000001', 'Who Was Arnold Ehret? The Man Behind the Mucusless Diet', 'who-was-arnold-ehret',
   'The story of the German educator whose own illness led him to a lifelong study of food, fasting and the "mucusless" path.',
   $l$Arnold Ehret (1866-1922) was a German educator, painter and health researcher whose ideas still shape natural-healing circles a century later. As a young man he suffered severely - recurring kidney inflammation, chronic coughs and exhausting fatigue that doctors of his time could not resolve. At 31 he declared himself "half-dead" in the sanatorium. It was there, he later wrote, that he began questioning the very food he was being fed.

His recovery, in his own telling, came through a period of fruit-eating and fasting in Berlin, followed by years of self-experiment. He walked long distances, tested different foods on his own body, and gradually built the theory he would later teach: that a mucus-forming diet - heavy in bread, dairy, meat and starches - leaves a residue he called "mucus" that accumulates and obstructs the body, while fruits and starchless vegetables leave the system freer.

In 1922 he published the Mucusless Diet Healing System, the book this program draws its daily rhythm from: a water-and-herb fast in the morning, fruit at midday, a starchless salad in the evening, and long gaps between meals. He also insisted - and this matters - on transition. Ehret repeatedly warned readers to change slowly, because a body used to heavy food can be overwhelmed by too much cleansing too fast. His term for the strong reactions during transition was the "healing crisis".

How to hold this history honestly: Ehret was a bold self-experimenter, not a licensed physician, and some of his claims outran the science of his day - and of ours. This app keeps what is genuinely useful (a calm rhythm of hydration, fruit, and starchless greens; patience; mental stillness) and wraps it in modern safety rails: every herb profile is checked against your personal health flags, fasting is locked away entirely for anyone who is pregnant, medicated, or underweight, and nothing here replaces medical care.

Ehret''s deepest lesson was not a food rule. It was this: the body is always working toward health, and our real task is to stop obstructing it. That sentence is the seed of everything you will do in this app.$l$,
   'free', 1),

  ('d0000000-0000-4000-8000-000000000002', 'Understanding V = P - O: The Vitality Formula', 'vitality-formula',
   'How the app turns your evening check-ins and weekly weigh-ins into a single, honest number.',
   $l$Vitality, in this program, is not a vibe - it is a number with a clear recipe: V = P - O. Power minus Obstruction.

Power (P) is fixed at 100. The idea is humbling and liberating at once: your body''s potential for energy, clarity and repair is not missing. It is constant. What changes is how much of it is blocked.

Obstruction (O) has two parts.

Structural obstruction is measured through weight. Your BMI is weight in kilograms divided by height in metres, squared. If your BMI sits at or below 23.5 - the range this model treats as structurally "clear" - it contributes zero obstruction. Above 23.5, every full BMI unit adds 2.5 points of obstruction, capped at 40 points so the number stays meaningful and kind.

Functional obstruction is measured through feeling. Each evening you answer three sliders, 0 to 10 each: digestive heaviness or bloating, morning sluggishness or brain fog, and tongue coating or mucus buildup. Together they add up to at most 30 points. These are honest signals - the body''s morning-after report on the day before.

Your Vitality score is simply 100 minus the two obstructions combined. If you weigh in at a BMI of 26 (about 6.25 points of structural obstruction) and your evening sliders total 8, your V is roughly 85.75. As weight eases and evenings feel lighter, V climbs - visibly, day by day.

Three ground rules make the formula safe. First, it is a self-reflection tool, not a medical diagnostic; a low V is a prompt for gentler choices, never a verdict. Second, if your BMI reaches 18.5 or below, the app stops framing anything as "weight loss" and switches to Maintenance & Rebuilding Mode, because below that line the work is nourishment, not cleansing. Third, trends matter more than single days. One glorious score after a hard fast is worth less than a slow, boring, upward line.

Watch the line, not the number. When obstruction falls even while life is busy and imperfect, that is the quiet proof that your rhythm is working - and that the power was there all along.$l$,
   'free', 2),

  ('d0000000-0000-4000-8000-000000000003', 'The Transition Principle: Slow Is Smooth, Smooth Is Fast', 'transition-principle',
   'Why Ehret insisted on gradual change, and how the app''s three protocol tiers protect you.',
   $l$The most ignored chapter of Ehret''s work is the one he cared about most: transition. He watched enthusiastic readers crash themselves into long fasts their bodies were not prepared for, and he spent pages pleading with them to slow down. His phrase might as well be ours: slow is smooth, and smooth is fast.

The body adapts to food the way it adapts to altitude. Someone who has eaten heavy, starchy meals for decades carries a digestive system tuned to that workload. Remove everything overnight and the body does not celebrate - it panics: headaches, dizziness, intense cravings, sometimes worse. Ehret called these reactions a healing crisis, but he also called the way through it "the most important part of the system". Go gently, and the same destination arrives without the storm.

This is why the app offers three protocol tiers, and why it will not even show them to you if your safety triage says no. Tier 1, Gentle Transition, removes the heaviest offenders first - processed foods, sugary drinks, deep-fried starches - while keeping familiar cooked meals in place. Tier 2, Active Cleansing, is the classic daily rhythm: morning water and herbal tea, fruit through midday, a starchless salad before 7 PM. Tier 3, Deep Reset, holds that rhythm strictly for experienced users whose bodies have already adapted over weeks of practice.

Some doors in this app are locked for your protection, and we want you to know it is deliberate. If any safety flag is present - pregnancy or breastfeeding, blood pressure or heart conditions, diabetes, kidney or liver conditions, prescription medication, or a history of eating disorders - the app locks fasting timers entirely, hides potent purgative herbs, and opens you in Gentle Nourishment Mode: hydration, ripe fruit, gentle salads and safe nutritional herbs, with a clear notice to involve your doctor.

Two final rules of transition. Never cleanse harder than you can eat calmly the next morning - recovery meals are part of the method, not a failure of it. And stop immediately if you feel faint, confused or unwell; the path has no finish line worth fainting for.

The paradox of cleansing is that gentleness is the shortcut. The tortoise was doing mucusless diet science all along.$l$,
   'free', 3)
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- DAILY QUOTES (rotation pool; display_date stays NULL)
-- ----------------------------------------------------------------------------
INSERT INTO daily_quotes (quote_text, author_or_theme, display_date)
VALUES
  ('The body is constantly striving toward health; our work is to stop obstructing it.', 'Arnold Ehret (paraphrase)', NULL),
  ('You are not broken. You are obstructed.', 'Mucusless Path', NULL),
  ('Each clean meal is a vote for the body you are becoming.', 'Mucusless Path', NULL),
  ('Stillness is a nutrient.', 'Mental Science', NULL),
  ('Healing is not a race. It is a rhythm.', 'Mucusless Path', NULL),
  ('Forgiveness lightens the body faster than any broth.', 'Mental Science - Ho''oponopono', NULL),
  ('The mucusless path is walked one evening salad at a time.', 'Mucusless Path', NULL),
  ('Nature does the healing when we remove what blocks it.', 'Arnold Ehret (paraphrase)', NULL),
  ('Water first. Worry later.', 'Daily Rhythm', NULL),
  ('The wave passes. The watcher remains.', 'Mental Science', NULL)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- SUBSCRIPTIONS for the revenue dashboard (spread across the last 30 days)
-- ----------------------------------------------------------------------------
INSERT INTO subscriptions (id, user_id, plan, provider, provider_reference, status, amount, currency, starts_at, expires_at, created_at)
VALUES
  ('e0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004', 'monthly', 'stripe',     'cs_seed_monthly_1', 'active',   9.99,  'USD', now() - interval '18 days', now() + interval '12 days', now() - interval '18 days'),
  ('e0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 'annual',  'paynow',     'PW-SEED-ANNUAL-1',  'active',   79.99, 'USD', now() - interval '25 days', now() + interval '340 days', now() - interval '25 days'),
  ('e0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000006', 'monthly', 'paynow',     'PW-SEED-MONTHLY-2', 'active',   9.99,  'USD', now() - interval '20 days', now() + interval '10 days', now() - interval '20 days'),
  ('e0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000007', 'monthly', 'google_play','GPA-SEED-0001',     'cancelled', 9.99, 'USD', now() - interval '35 days', now() - interval '5 days',  now() - interval '35 days'),
  ('e0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000006', 'monthly', 'apple',      'IAP-SEED-0002',     'active',   9.99,  'USD', now() - interval '9 days',  now() + interval '21 days', now() - interval '9 days'),
  ('e0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001', 'annual',  'stripe',     'cs_seed_annual_1',  'active',   79.99, 'USD', now() - interval '3 days',  now() + interval '362 days', now() - interval '3 days')
ON CONFLICT (id) DO NOTHING;

INSERT INTO payment_events (provider, event_type, payload)
VALUES
  ('stripe',  'checkout.session.completed', '{"seed": true, "note": "Seed example - real events arrive from Stripe webhooks."}'::jsonb),
  ('paynow',  'payment.result',             '{"seed": true, "note": "Seed example - real events arrive from Paynow result URLs."}'::jsonb);

-- ----------------------------------------------------------------------------
-- HEALER INBOX sample
-- ----------------------------------------------------------------------------
INSERT INTO healer_messages (id, user_id, question, reply, status, created_at, replied_at)
VALUES
  ('f0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000004',
   'On the annual plan - can I take moringa and chamomile on the same evening?',
   'Yes, with a small gap. Take the moringa at midday with your fruit, and the chamomile 60-90 minutes before sleep. Keep each at the seeded dosage and let me know how your evening fog score responds over the week.',
   'answered', now() - interval '6 days', now() - interval '5 days'),
  ('f0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000006',
   'My evening fog stays at 5 even though my weight is moving. What should I change first?',
   NULL, 'pending', now() - interval '2 days', NULL)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- APP SETTINGS
-- ----------------------------------------------------------------------------
INSERT INTO app_settings (key, value)
VALUES
  ('pricing', '{"monthly": 9.99, "annual": 79.99, "currency": "USD", "monthlyProductId": "premium_monthly", "annualProductId": "premium_annual"}'::jsonb),
  ('hydration_goal_cups', '8'::jsonb),
  ('default_voucher_days', '30'::jsonb),
  ('evening_cutoff', '"19:00"'::jsonb),
  ('evening_reminder_time', '"18:30"'::jsonb),
  ('medical_notice', '"This app offers traditional wellness practices, not medical treatment. It does not diagnose, treat or cure any condition. If any safety flag applies to you, or you ever feel unwell on this path, consult a qualified healthcare professional before continuing. Fasting tools are locked for your protection."'::jsonb),
  ('gentle_mode_notice', '"Gentle Nourishment Mode is active. Intense fasting timers are locked and potent purgative herbs are hidden. Your rhythm focuses on hydration, ripe fruit, gentle salads and safe nutritional herbs. Please review this mode with your healthcare provider."'::jsonb)
ON CONFLICT (key) DO NOTHING;

COMMIT;
