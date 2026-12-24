import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead. The starter list is
// written out in full, IDs and times included, so it is identical on every device and nothing
// elsewhere in the code can change what this migration did.

const TIME_PATTERN =
  '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z';
const time = (col: string) =>
  `${col} GLOB '${TIME_PATTERN}' AND strftime('%Y-%m-%dT%H:%M:%fZ', ${col}) IS ${col}`;

const sql = `
-- A JSON list of text, such as ["RDL","Barbell RDL"].
ALTER TABLE exercises ADD COLUMN nicknames TEXT NOT NULL DEFAULT '[]'
  CHECK (json_valid(nicknames) AND json_type(nicknames) = 'array');
ALTER TABLE exercises ADD COLUMN movement TEXT NOT NULL DEFAULT 'compound'
  CHECK (movement IN ('compound', 'isolation'));
ALTER TABLE exercises ADD COLUMN weight_entry TEXT NOT NULL DEFAULT 'total'
  CHECK (weight_entry IN ('total', 'per_hand'));

-- Secondary muscles get a level: 1 works hard, 2 works less. Primary muscles have none. SQLite
-- can't add a rule across columns to an existing table, so the table is rebuilt with every row,
-- deleted ones included. Secondary muscles saved before levels existed become level 1.
CREATE TABLE exercise_muscles_new (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(id) = 36 AND id GLOB '[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]-[0-9a-f][0-9a-f][0-9a-f][0-9a-f]-[0-9a-f][0-9a-f][0-9a-f][0-9a-f]-[0-9a-f][0-9a-f][0-9a-f][0-9a-f]-[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]'),
  exercise_id TEXT NOT NULL REFERENCES exercises (id),
  muscle_key TEXT NOT NULL REFERENCES muscles (key),
  role TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  level INTEGER CHECK (level IS NULL OR level IN (1, 2)),
  created_at TEXT NOT NULL CHECK (${time('created_at')}),
  updated_at TEXT NOT NULL CHECK (${time('updated_at')}),
  deleted_at TEXT CHECK (deleted_at IS NULL OR (${time('deleted_at')})),
  CHECK ((role = 'secondary') = (level IS NOT NULL))
) STRICT;
INSERT INTO exercise_muscles_new
    (id, exercise_id, muscle_key, role, level, created_at, updated_at, deleted_at)
  SELECT id, exercise_id, muscle_key, role, CASE role WHEN 'secondary' THEN 1 END,
    created_at, updated_at, deleted_at
  FROM exercise_muscles;
DROP TABLE exercise_muscles;
ALTER TABLE exercise_muscles_new RENAME TO exercise_muscles;
CREATE UNIQUE INDEX exercise_muscles_one_per_muscle
  ON exercise_muscles (exercise_id, muscle_key) WHERE deleted_at IS NULL;
CREATE INDEX exercise_muscles_by_exercise ON exercise_muscles (exercise_id);

-- id, name, nicknames, equipment, load type, movement, weight entry, load increment and unit
INSERT INTO exercises
    (id, name, nicknames, equipment, load_type, movement, weight_entry, load_increment,
     load_increment_unit, is_custom, is_archived, created_at, updated_at)
  SELECT column1, column2, column3, column4, column5, column6, column7, column8, column9,
    0, 0, '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'
  FROM (VALUES
  -- Chest
  ('9733e470-ffe4-4507-a04a-caeae0faf00e', 'Barbell bench press', '["Bench press","Flat bench"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('57e3af03-77ff-47f4-8987-5c0d57baecb2', 'Incline barbell bench press', '["Incline bench"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('d8d0261e-2439-4b24-ae55-a147a97a242b', 'Dumbbell bench press', '["DB bench","Flat dumbbell press"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('f5b7a79f-7308-4a16-83c6-3d51d3e2d2bb', 'Incline dumbbell bench press', '["Incline DB press"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('f51de62f-c619-461b-80b0-b600b75cc4c9', 'Machine chest press', '["Seated chest press"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('81505904-7428-481a-8c9c-dab86da46131', 'Smith machine incline press', '["Smith incline bench"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('360ae8c1-8bd5-4800-8dee-16e2e076bc82', 'Push-up', '["Press-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('9de6ea86-a6e1-463d-bd9d-cea06bb157c4', 'Dip', '["Chest dip","Triceps dip","Parallel bar dip"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('9444d656-dc3a-42c3-a435-95d4b1cbb4b2', 'Assisted dip', '["Dip machine"]', 'machine', 'assisted', 'compound', 'total', 10, 'lb'),
  ('7f4c0f91-2bd1-4473-ac42-21939f236726', 'Cable fly', '["Cable crossover","Cable flye"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('1256faf6-7e99-4b53-89c1-9ef664b5cd7a', 'Pec deck', '["Machine fly","Chest fly machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('3acc95f6-cd09-454d-8bef-00f769d82576', 'Dumbbell fly', '["DB fly","Dumbbell flye"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  -- Shoulders and traps
  ('bde95fb3-c71a-46a4-ac1b-ab9e8f315048', 'Overhead press', '["OHP","Military press","Barbell shoulder press"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('4540a6c3-6a3a-48df-8dbf-3eb773fdb871', 'Dumbbell shoulder press', '["DB shoulder press","Seated dumbbell press"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('8b047714-04a0-426e-94ba-7e6cbf4aa8fa', 'Machine shoulder press', '["Shoulder press machine"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('c4e934ff-565d-4917-9a0b-73ec629d4588', 'Dumbbell lateral raise', '["Side raise","DB lateral raise"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('0824880e-7195-4281-a8c2-03e0f4cb1821', 'Cable lateral raise', '["Cable side raise"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('6819e838-56b7-4b26-b50e-48a05c49c160', 'Machine lateral raise', '["Lateral raise machine"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('169c7e7f-68b5-4ac5-95f1-0ae2f47e2447', 'Dumbbell rear delt fly', '["Reverse fly","Bent-over lateral raise"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('ac888249-bdf9-46e7-b6a7-5b32c8f79cae', 'Reverse pec deck', '["Rear delt machine","Reverse machine fly"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('8cccffcc-c9e6-4a4a-863b-6445501e042c', 'Face pull', '["Rope face pull"]', 'cable', 'external', 'compound', 'total', 5, 'lb'),
  ('8c00d0fe-7ba1-4b1f-95fa-64b540bc469e', 'Upright row', '["Barbell upright row"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('ecc64313-58a2-469c-b878-d510379c8714', 'Barbell shrug', '["BB shrug"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('dc329d20-9df0-4379-9b75-6441c1b31822', 'Dumbbell shrug', '["DB shrug"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  -- Back
  ('c59cfbe7-1bfd-4773-b4bf-b3e070f0540c', 'Pull-up', '["Overhand pull-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('d8f795fd-6a06-4c0f-bf72-0cb4648e9d54', 'Chin-up', '["Underhand pull-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('82734b28-868d-4a8d-8c39-970a8869bd16', 'Assisted pull-up', '["Pull-up machine","Assisted chin-up"]', 'machine', 'assisted', 'compound', 'total', 10, 'lb'),
  ('0498ee5f-cb50-4006-a198-a2efc742836e', 'Lat pulldown', '["Pulldown","Wide-grip pulldown"]', 'cable', 'external', 'compound', 'total', 10, 'lb'),
  ('e89e47e1-0727-459a-b21b-358fc8678d68', 'Close-grip lat pulldown', '["Neutral-grip pulldown","V-bar pulldown"]', 'cable', 'external', 'compound', 'total', 10, 'lb'),
  ('1613553b-da88-4dbe-920e-1a0379453fcb', 'Straight-arm pulldown', '["Lat pushdown","Cable pullover"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('e879fa84-9cfc-4854-9259-e08f25993e9a', 'Barbell row', '["Bent-over row","BB row"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('56c1e3cf-cfa3-4d01-a70d-23d1bf7f0e4a', 'One-arm dumbbell row', '["DB row","Single-arm row"]', 'dumbbell', 'external', 'compound', 'total', 5, 'lb'),
  ('dbefaf5d-c22b-4764-abeb-8fe23f89c785', 'Chest-supported dumbbell row', '["Incline dumbbell row","Seal row"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('445f2e18-4fb4-4c78-9e86-fda0ceaaab4d', 'T-bar row', '["Landmine row"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('40f6379e-8267-4e9a-8984-d8daf28e942d', 'Seated cable row', '["Cable row","Low row"]', 'cable', 'external', 'compound', 'total', 10, 'lb'),
  ('e712c4d1-4fd3-4289-97d6-7b31d4745934', 'Machine row', '["Seated row machine","Chest-supported machine row"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('bd494138-21b2-4b84-864d-fc3621eb55ad', 'Inverted row', '["Bodyweight row","Australian pull-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  -- Hinges and lower back
  ('b53168ed-8135-437b-a816-9bd05824b7aa', 'Deadlift', '["Conventional deadlift"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('afe8e911-a1f6-4f9d-96ba-374136aafd79', 'Sumo deadlift', '["Wide-stance deadlift"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('41156f85-9773-44da-a59c-64805d5ab03f', 'Trap bar deadlift', '["Hex bar deadlift"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('a449940b-2aeb-4a35-92c0-8ef5395cb9e5', 'Romanian deadlift', '["RDL","Barbell RDL"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('a8eadc24-ee09-4755-a090-a7c48f6aed87', 'Dumbbell Romanian deadlift', '["DB RDL","Dumbbell RDL"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('e2e38c50-b619-426d-824c-7b1615365fe1', 'Back extension', '["Hyperextension","45-degree back extension"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('ec14d2c9-404e-425d-9b17-e98f52699834', 'Machine back extension', '["Lower back machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('820d3bb8-c601-4a21-b34d-20b36ebf0916', 'Kettlebell swing', '["KB swing","Russian swing"]', 'kettlebell', 'external', 'compound', 'total', 10, 'lb'),
  -- Quads, glutes and adductors
  ('06e46587-1035-4e0f-85d1-3ca08984176f', 'Barbell back squat', '["Squat","Back squat"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('e78abb9d-8654-492c-8219-e4e2ab240360', 'Front squat', '["Barbell front squat"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('28fb8cc0-01a9-4a11-9dbe-477609beabcc', 'Goblet squat', '["Dumbbell goblet squat"]', 'dumbbell', 'external', 'compound', 'total', 5, 'lb'),
  ('ee5854ad-a833-4e18-97ed-34ab499d7468', 'Hack squat', '["Machine hack squat"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('6c191aa7-c9dc-4835-bf87-fd1cf03910a3', 'Smith machine squat', '["Smith squat"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('cb185897-5518-4788-b866-e79788625b72', 'Leg press', '["Sled press","45-degree leg press"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('bb59dc49-9a93-4bb9-8edd-e08d20a179d8', 'Bulgarian split squat', '["BSS","Rear-foot-elevated split squat"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('114522f7-7d12-46cc-a2d2-3e5ce23e27d1', 'Dumbbell walking lunge', '["Lunge","Walking lunge"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('8c35c1e2-1a40-46ba-b24f-bd2a3a528296', 'Leg extension', '["Quad extension","Knee extension"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('28472eba-1fb4-4a82-9f28-77c53cdfc0a6', 'Barbell hip thrust', '["Hip thrust"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('685baa3e-f76b-4865-ac97-a9fcf50519dc', 'Cable glute kickback', '["Glute kickback","Cable kickback"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('e0459789-4bd7-4f58-8d96-32294c625788', 'Hip abduction machine', '["Abductor machine","Outer thigh machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('7c0331cd-bda2-4268-b594-f3718427a949', 'Hip adduction machine', '["Adductor machine","Inner thigh machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('9aa9a3b7-c5b1-4686-b43d-a020b78297e8', 'Cable hip adduction', '["Standing cable adduction"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  -- Hamstrings and calves
  ('180d3711-8dd5-43e1-89fc-9fc662ab58ec', 'Lying leg curl', '["Prone leg curl","Hamstring curl"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('74b36027-b632-4e41-a324-4eb6a50e2e5b', 'Seated leg curl', '["Seated hamstring curl"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('9d2adbda-0912-4adb-841b-73a8ed3676cb', 'Standing calf raise', '["Calf raise machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('8666dfad-9d3f-425a-9381-358de0fd33a9', 'Seated calf raise', '["Seated calf machine"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('f5de1119-c9ca-4d4c-b932-bbc67912f668', 'Leg press calf raise', '["Calf press"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  -- Arms
  ('f224d1ec-1057-4ab4-a99b-cdce55d02345', 'Barbell curl', '["BB curl","Straight-bar curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('e58bd46e-07cc-4e46-9c2c-fd4c0df0eb49', 'EZ-bar curl', '["Easy bar curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('3bc6015e-d8e2-4412-a58b-c7973b25bf2c', 'Dumbbell curl', '["DB curl","Bicep curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('606ed9c7-b4f0-4f27-98fc-7de94efc956a', 'Incline dumbbell curl', '["Incline curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('9f69c4e0-1384-4de4-ad71-2d1074c228d9', 'Hammer curl', '["Neutral-grip curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('fda0f4ad-21a7-485c-bbab-dffd86a71d0d', 'Preacher curl', '["EZ-bar preacher curl","Scott curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('99e8758f-3f39-4a02-8c11-2c59db012633', 'Cable curl', '["Cable bicep curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('64331a43-20e5-42b4-b35f-956b8d537f0b', 'Close-grip bench press', '["CGBP"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('c3c88f73-4da6-468a-b316-32f3fb766d26', 'Triceps pushdown', '["Rope pushdown","Cable pushdown"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('23023368-4b68-4b59-bafd-2908e28fde65', 'Overhead cable triceps extension', '["Overhead rope extension"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('2b4555df-04d6-4489-bbcb-53c1be6ecaaa', 'Skull crusher', '["Lying triceps extension","French press"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('6e204d9f-f419-4014-9941-8b9db2d3db5b', 'Dumbbell overhead triceps extension', '["DB overhead extension"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('d5c49486-0917-4cbd-be98-a0dc564b935b', 'Reverse curl', '["Overhand curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('72515116-d40f-4a52-8ebb-4fcb36df8a97', 'Wrist curl', '["Barbell wrist curl","Forearm curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('cc2141d0-6924-4cc2-96ab-d057d8edd5db', 'Reverse wrist curl', '["Wrist extension"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  -- Abs and obliques
  ('2d2e050f-5f61-4bb9-a869-52d17d1d8b29', 'Crunch', '["Ab crunch"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('501b4a15-f0b8-4af9-baf3-b40ee4acacdd', 'Cable crunch', '["Kneeling cable crunch"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('5d798cb6-dc2c-470c-b719-8be0573dd7b2', 'Machine crunch', '["Ab machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('4e5ad9cf-0fad-4dd2-a942-9c53a983a05f', 'Hanging leg raise', '["Hanging knee raise","Leg raise"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('051c3f2f-098e-467a-93e8-8203a2151e88', 'Ab wheel rollout', '["Ab roller","Ab wheel"]', 'other', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('ddccaed8-9d58-4d7b-9469-3623b515bb2e', 'Cable woodchop', '["Woodchopper","Cable chop"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('006c2926-f903-4e04-93a3-59591044f465', 'Russian twist', '["Seated twist"]', 'bodyweight', 'bodyweight', 'isolation', 'total', 5, 'lb'),
  ('f07b47d4-2ff3-41d4-afeb-4e4264db387f', 'Dumbbell side bend', '["Side bend","Oblique bend"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb')
  );

-- id, exercise, muscle, role, level
INSERT INTO exercise_muscles
    (id, exercise_id, muscle_key, role, level, created_at, updated_at)
  SELECT column1, column2, column3, column4, column5,
    '2026-12-24T00:00:00.000Z', '2026-12-24T00:00:00.000Z'
  FROM (VALUES
  -- Chest
  -- Barbell bench press
  ('db7b8c9f-def4-486f-bb54-68db5febc7d7', '9733e470-ffe4-4507-a04a-caeae0faf00e', 'chest', 'primary', NULL),
  ('c3559766-b925-4332-85fe-b1a669a141d3', '9733e470-ffe4-4507-a04a-caeae0faf00e', 'front_delts', 'secondary', 1),
  ('36dc97d3-9be2-4533-976f-7adc97a00bbc', '9733e470-ffe4-4507-a04a-caeae0faf00e', 'triceps', 'secondary', 1),
  -- Incline barbell bench press
  ('ae3d67a0-ef77-46e2-8e0a-61167dab970b', '57e3af03-77ff-47f4-8987-5c0d57baecb2', 'chest', 'primary', NULL),
  ('b30592ff-b827-4584-a351-2bad38f45919', '57e3af03-77ff-47f4-8987-5c0d57baecb2', 'front_delts', 'secondary', 1),
  ('fb521ede-2740-4383-bd69-1273871c098e', '57e3af03-77ff-47f4-8987-5c0d57baecb2', 'triceps', 'secondary', 1),
  -- Dumbbell bench press
  ('2e288d85-ae17-4249-bcb8-e45d0929a5bb', 'd8d0261e-2439-4b24-ae55-a147a97a242b', 'chest', 'primary', NULL),
  ('ea1e0ebb-228a-43ae-ace1-e3c7f052b066', 'd8d0261e-2439-4b24-ae55-a147a97a242b', 'front_delts', 'secondary', 1),
  ('406b2085-89ce-415e-8c6d-fdbf3ba9efe1', 'd8d0261e-2439-4b24-ae55-a147a97a242b', 'triceps', 'secondary', 1),
  -- Incline dumbbell bench press
  ('838ab199-1384-4e39-9fa8-fcf5b5ec6b36', 'f5b7a79f-7308-4a16-83c6-3d51d3e2d2bb', 'chest', 'primary', NULL),
  ('3589ac98-c98d-435a-8aa2-7cc8051cd33f', 'f5b7a79f-7308-4a16-83c6-3d51d3e2d2bb', 'front_delts', 'secondary', 1),
  ('de651233-031a-4980-aaf6-6a790efa5339', 'f5b7a79f-7308-4a16-83c6-3d51d3e2d2bb', 'triceps', 'secondary', 1),
  -- Machine chest press
  ('c6441faf-c406-4d12-a387-4a309927d13b', 'f51de62f-c619-461b-80b0-b600b75cc4c9', 'chest', 'primary', NULL),
  ('ecdc396a-9f20-412f-80a5-e42337782f60', 'f51de62f-c619-461b-80b0-b600b75cc4c9', 'front_delts', 'secondary', 1),
  ('bddb8e59-339c-445d-96de-58c0663931fa', 'f51de62f-c619-461b-80b0-b600b75cc4c9', 'triceps', 'secondary', 1),
  -- Smith machine incline press
  ('aa54389c-01aa-431d-ad7d-2aea371ba2f3', '81505904-7428-481a-8c9c-dab86da46131', 'chest', 'primary', NULL),
  ('67917640-5f00-48b0-b19c-91f4cb2e79ec', '81505904-7428-481a-8c9c-dab86da46131', 'front_delts', 'secondary', 1),
  ('2685475c-3cbd-4d2d-8a40-f4778d1db5d0', '81505904-7428-481a-8c9c-dab86da46131', 'triceps', 'secondary', 1),
  -- Push-up
  ('3d0a1968-2bb8-4138-a8a9-93741006eafc', '360ae8c1-8bd5-4800-8dee-16e2e076bc82', 'chest', 'primary', NULL),
  ('7eb0e3e5-35ba-4389-aaa6-20aad10d6431', '360ae8c1-8bd5-4800-8dee-16e2e076bc82', 'front_delts', 'secondary', 1),
  ('0131d923-b4f3-426c-acdc-2a9cf8d43ef3', '360ae8c1-8bd5-4800-8dee-16e2e076bc82', 'triceps', 'secondary', 1),
  -- Dip
  ('52624135-c728-4fb0-a99c-d081ff65da8b', '9de6ea86-a6e1-463d-bd9d-cea06bb157c4', 'chest', 'primary', NULL),
  ('61b3b943-c448-477e-a0d8-e953daa11b10', '9de6ea86-a6e1-463d-bd9d-cea06bb157c4', 'triceps', 'primary', NULL),
  ('5b111b8c-cce4-416e-82d6-e7fd5c3d7081', '9de6ea86-a6e1-463d-bd9d-cea06bb157c4', 'front_delts', 'secondary', 2),
  -- Assisted dip
  ('f98bc649-7c98-4b9d-8558-8cb86cc89518', '9444d656-dc3a-42c3-a435-95d4b1cbb4b2', 'chest', 'primary', NULL),
  ('f887376b-af41-46ce-bd51-589689554f46', '9444d656-dc3a-42c3-a435-95d4b1cbb4b2', 'triceps', 'primary', NULL),
  ('c6a7b209-f620-41c1-960d-3429b53db142', '9444d656-dc3a-42c3-a435-95d4b1cbb4b2', 'front_delts', 'secondary', 2),
  -- Cable fly
  ('4382f3b2-1cdd-4a82-85a1-50f37c8265ac', '7f4c0f91-2bd1-4473-ac42-21939f236726', 'chest', 'primary', NULL),
  ('184a632c-4466-4151-b86e-42194dcb77a9', '7f4c0f91-2bd1-4473-ac42-21939f236726', 'front_delts', 'secondary', 2),
  -- Pec deck
  ('cd3982bd-6d5a-4a9b-9af2-df4eb66de11a', '1256faf6-7e99-4b53-89c1-9ef664b5cd7a', 'chest', 'primary', NULL),
  ('de28b817-244f-4095-9785-cbdd65048409', '1256faf6-7e99-4b53-89c1-9ef664b5cd7a', 'front_delts', 'secondary', 2),
  -- Dumbbell fly
  ('fcabb6e7-fdf7-4782-a717-8ff8dcfdc645', '3acc95f6-cd09-454d-8bef-00f769d82576', 'chest', 'primary', NULL),
  ('2bbce7eb-4d72-4a07-b71d-4d6e19b87782', '3acc95f6-cd09-454d-8bef-00f769d82576', 'front_delts', 'secondary', 2),
  -- Shoulders and traps
  -- Overhead press
  ('3570eabf-e864-4621-ba59-a5d8f1be36fd', 'bde95fb3-c71a-46a4-ac1b-ab9e8f315048', 'front_delts', 'primary', NULL),
  ('e8fa1c4e-ba28-4fd6-bcd7-0a731d1dd5af', 'bde95fb3-c71a-46a4-ac1b-ab9e8f315048', 'side_delts', 'secondary', 1),
  ('2a0eeecb-0ca4-4db7-bae9-45830cae2abb', 'bde95fb3-c71a-46a4-ac1b-ab9e8f315048', 'triceps', 'secondary', 1),
  -- Dumbbell shoulder press
  ('6f9f29fa-86fb-4588-baf8-b6d6bca4f50b', '4540a6c3-6a3a-48df-8dbf-3eb773fdb871', 'front_delts', 'primary', NULL),
  ('a925408a-845b-4f79-b649-1a9990b37276', '4540a6c3-6a3a-48df-8dbf-3eb773fdb871', 'side_delts', 'secondary', 1),
  ('4b5f1865-587f-46d2-a0e4-b62631add76a', '4540a6c3-6a3a-48df-8dbf-3eb773fdb871', 'triceps', 'secondary', 1),
  -- Machine shoulder press
  ('ecc5231c-a8f5-426d-8ec7-4cfaa54a122c', '8b047714-04a0-426e-94ba-7e6cbf4aa8fa', 'front_delts', 'primary', NULL),
  ('36ca6d00-50d0-4b35-aabe-8ca3c71ba58b', '8b047714-04a0-426e-94ba-7e6cbf4aa8fa', 'side_delts', 'secondary', 1),
  ('bf1091d9-9572-422c-8b7a-61015a14deca', '8b047714-04a0-426e-94ba-7e6cbf4aa8fa', 'triceps', 'secondary', 1),
  -- Dumbbell lateral raise
  ('52f1e204-20a1-4443-a088-522986e9e553', 'c4e934ff-565d-4917-9a0b-73ec629d4588', 'side_delts', 'primary', NULL),
  -- Cable lateral raise
  ('1a861642-a4eb-43eb-adce-942e554597d7', '0824880e-7195-4281-a8c2-03e0f4cb1821', 'side_delts', 'primary', NULL),
  -- Machine lateral raise
  ('02382e47-cc6b-4409-b65e-d1079fefe0e8', '6819e838-56b7-4b26-b50e-48a05c49c160', 'side_delts', 'primary', NULL),
  -- Dumbbell rear delt fly
  ('defec29c-9db4-4eae-a4ba-26351800dd9f', '169c7e7f-68b5-4ac5-95f1-0ae2f47e2447', 'rear_delts', 'primary', NULL),
  ('9e6ec3b1-53e5-488a-b163-04dff0c66cc3', '169c7e7f-68b5-4ac5-95f1-0ae2f47e2447', 'upper_back', 'secondary', 2),
  -- Reverse pec deck
  ('fe95f8c1-0174-4752-8b7c-67f0c3757326', 'ac888249-bdf9-46e7-b6a7-5b32c8f79cae', 'rear_delts', 'primary', NULL),
  ('35ae104a-ffe5-4c86-ab62-2aedf173b59b', 'ac888249-bdf9-46e7-b6a7-5b32c8f79cae', 'upper_back', 'secondary', 2),
  -- Face pull
  ('ee3a39c4-cfb4-4d12-a5f9-4e8cdb82df29', '8cccffcc-c9e6-4a4a-863b-6445501e042c', 'rear_delts', 'primary', NULL),
  ('5e8d148b-75ca-4eff-81c6-e6dba40a3379', '8cccffcc-c9e6-4a4a-863b-6445501e042c', 'upper_back', 'secondary', 1),
  -- Upright row
  ('17506640-e2e5-4719-8eaa-d09e58ea4b58', '8c00d0fe-7ba1-4b1f-95fa-64b540bc469e', 'side_delts', 'primary', NULL),
  ('90ce2b8a-dc6b-4d3b-a341-fbbce03f8f3c', '8c00d0fe-7ba1-4b1f-95fa-64b540bc469e', 'traps', 'primary', NULL),
  -- Barbell shrug
  ('cb84803f-61c4-42a5-9f4f-54a80ba8b7df', 'ecc64313-58a2-469c-b878-d510379c8714', 'traps', 'primary', NULL),
  -- Dumbbell shrug
  ('445066ff-99ce-4531-95ba-3d553b3a1115', 'dc329d20-9df0-4379-9b75-6441c1b31822', 'traps', 'primary', NULL),
  -- Back
  -- Pull-up
  ('c718dc20-6fbe-46fb-81f2-003410f577a8', 'c59cfbe7-1bfd-4773-b4bf-b3e070f0540c', 'lats', 'primary', NULL),
  ('d50b4533-285c-4fbd-90f9-51917283094f', 'c59cfbe7-1bfd-4773-b4bf-b3e070f0540c', 'biceps', 'secondary', 1),
  ('c19ad660-f940-4568-bebd-08bb37a98c8a', 'c59cfbe7-1bfd-4773-b4bf-b3e070f0540c', 'upper_back', 'secondary', 1),
  -- Chin-up
  ('a680f8f8-9731-4979-8d79-43b5cc7c02b3', 'd8f795fd-6a06-4c0f-bf72-0cb4648e9d54', 'lats', 'primary', NULL),
  ('42385e1d-4531-4a09-8d8f-9ff0c1bd06ed', 'd8f795fd-6a06-4c0f-bf72-0cb4648e9d54', 'biceps', 'secondary', 1),
  ('bb30086e-2ce9-432f-814f-4fa47fae52df', 'd8f795fd-6a06-4c0f-bf72-0cb4648e9d54', 'upper_back', 'secondary', 1),
  -- Assisted pull-up
  ('3cfa5d0d-24dd-4dd6-88d7-c93317db8b8e', '82734b28-868d-4a8d-8c39-970a8869bd16', 'lats', 'primary', NULL),
  ('cea3dd62-6ef5-4722-bcb7-83f32a6879cc', '82734b28-868d-4a8d-8c39-970a8869bd16', 'biceps', 'secondary', 1),
  ('4c0c72a7-af8c-48cf-8428-c62f1931b500', '82734b28-868d-4a8d-8c39-970a8869bd16', 'upper_back', 'secondary', 1),
  -- Lat pulldown
  ('26165cea-4dc5-4e48-ba74-17ba620629de', '0498ee5f-cb50-4006-a198-a2efc742836e', 'lats', 'primary', NULL),
  ('76f86769-ff86-4455-a78b-00be2970fc97', '0498ee5f-cb50-4006-a198-a2efc742836e', 'biceps', 'secondary', 1),
  ('51df618a-a6cf-4274-b984-17b5ec406342', '0498ee5f-cb50-4006-a198-a2efc742836e', 'upper_back', 'secondary', 1),
  -- Close-grip lat pulldown
  ('4b4e6353-184c-409a-b452-e54126fd470d', 'e89e47e1-0727-459a-b21b-358fc8678d68', 'lats', 'primary', NULL),
  ('511a7bc8-6338-4c86-a3be-268ba65ce840', 'e89e47e1-0727-459a-b21b-358fc8678d68', 'biceps', 'secondary', 1),
  ('22e9fc3b-b87b-4772-88f4-bced38adde23', 'e89e47e1-0727-459a-b21b-358fc8678d68', 'upper_back', 'secondary', 1),
  -- Straight-arm pulldown
  ('32a49521-bd57-4eb5-8464-1fec3bdc391d', '1613553b-da88-4dbe-920e-1a0379453fcb', 'lats', 'primary', NULL),
  -- Barbell row
  ('fdcf863e-b2c6-46da-956f-a2833fe0dfd5', 'e879fa84-9cfc-4854-9259-e08f25993e9a', 'lats', 'primary', NULL),
  ('4f93edd1-6493-4117-8afe-37d64ca06ab0', 'e879fa84-9cfc-4854-9259-e08f25993e9a', 'upper_back', 'primary', NULL),
  ('3746769f-1587-4fb4-b6be-40bc96112a76', 'e879fa84-9cfc-4854-9259-e08f25993e9a', 'biceps', 'secondary', 1),
  ('75456ffe-a142-457d-b213-300586660404', 'e879fa84-9cfc-4854-9259-e08f25993e9a', 'rear_delts', 'secondary', 2),
  ('f6e14d66-529b-4eb2-aefb-4968495d7701', 'e879fa84-9cfc-4854-9259-e08f25993e9a', 'lower_back', 'secondary', 2),
  -- One-arm dumbbell row
  ('b9c75af6-63fd-4b94-869c-13de65b57f0c', '56c1e3cf-cfa3-4d01-a70d-23d1bf7f0e4a', 'lats', 'primary', NULL),
  ('52439440-8e5a-4eb8-8ba4-419674853ad6', '56c1e3cf-cfa3-4d01-a70d-23d1bf7f0e4a', 'upper_back', 'primary', NULL),
  ('9c8b4e3b-46f1-447f-aa12-9d8c6ddbae7c', '56c1e3cf-cfa3-4d01-a70d-23d1bf7f0e4a', 'biceps', 'secondary', 1),
  ('b03ae84c-b316-46e4-9704-c9cdab53bb40', '56c1e3cf-cfa3-4d01-a70d-23d1bf7f0e4a', 'rear_delts', 'secondary', 2),
  -- Chest-supported dumbbell row
  ('5061d714-6478-417c-8e39-ef9b101f48bd', 'dbefaf5d-c22b-4764-abeb-8fe23f89c785', 'lats', 'primary', NULL),
  ('d0ed8c0c-7f06-4c9b-ae55-ff0c65974551', 'dbefaf5d-c22b-4764-abeb-8fe23f89c785', 'upper_back', 'primary', NULL),
  ('30f4561e-d413-4886-83f8-85d31aa997ee', 'dbefaf5d-c22b-4764-abeb-8fe23f89c785', 'biceps', 'secondary', 1),
  ('663d2b8b-b9f5-4937-8345-e0b249ed9a95', 'dbefaf5d-c22b-4764-abeb-8fe23f89c785', 'rear_delts', 'secondary', 2),
  -- T-bar row
  ('142920c0-ab97-4918-b43e-caca2716bbd8', '445f2e18-4fb4-4c78-9e86-fda0ceaaab4d', 'lats', 'primary', NULL),
  ('8e1dd225-ad42-419b-b28c-445e9d197548', '445f2e18-4fb4-4c78-9e86-fda0ceaaab4d', 'upper_back', 'primary', NULL),
  ('bd1ca842-2764-4565-a7a1-f0ecda7dd65f', '445f2e18-4fb4-4c78-9e86-fda0ceaaab4d', 'biceps', 'secondary', 1),
  ('1ea42723-4a63-4be3-b4a1-90d24c85fae8', '445f2e18-4fb4-4c78-9e86-fda0ceaaab4d', 'rear_delts', 'secondary', 2),
  -- Seated cable row
  ('dd0a9adb-4c99-4209-817c-30a4a86c26ef', '40f6379e-8267-4e9a-8984-d8daf28e942d', 'lats', 'primary', NULL),
  ('75039206-f5aa-4304-98ed-18138f1edea1', '40f6379e-8267-4e9a-8984-d8daf28e942d', 'upper_back', 'primary', NULL),
  ('e5c942a6-1249-431d-9676-e8b87aa917ff', '40f6379e-8267-4e9a-8984-d8daf28e942d', 'biceps', 'secondary', 1),
  ('b3123add-e2bd-4b58-94ae-334b09df2992', '40f6379e-8267-4e9a-8984-d8daf28e942d', 'rear_delts', 'secondary', 2),
  -- Machine row
  ('78a678f2-3b61-4d97-8ce9-6d2af20744c8', 'e712c4d1-4fd3-4289-97d6-7b31d4745934', 'lats', 'primary', NULL),
  ('874735de-cdee-4a86-8683-3aa59ebe4198', 'e712c4d1-4fd3-4289-97d6-7b31d4745934', 'upper_back', 'primary', NULL),
  ('a9af3459-ede9-49b5-8377-5e41352573bd', 'e712c4d1-4fd3-4289-97d6-7b31d4745934', 'biceps', 'secondary', 1),
  ('37195f2f-7e1f-46e2-888d-22e080fd006a', 'e712c4d1-4fd3-4289-97d6-7b31d4745934', 'rear_delts', 'secondary', 2),
  -- Inverted row
  ('9c7d91e0-027b-4d16-9a5e-7cdc459be18f', 'bd494138-21b2-4b84-864d-fc3621eb55ad', 'lats', 'primary', NULL),
  ('2de4f192-58c0-4e2d-afee-92b72f9239e0', 'bd494138-21b2-4b84-864d-fc3621eb55ad', 'upper_back', 'primary', NULL),
  ('62b80666-7d78-48bc-9d46-14cb14415bc2', 'bd494138-21b2-4b84-864d-fc3621eb55ad', 'biceps', 'secondary', 1),
  ('856d4935-f921-41c4-a9e6-c146ddf7328e', 'bd494138-21b2-4b84-864d-fc3621eb55ad', 'rear_delts', 'secondary', 2),
  -- Hinges and lower back
  -- Deadlift
  ('f14bd97d-1ff0-43b3-83f6-6ac937b43d29', 'b53168ed-8135-437b-a816-9bd05824b7aa', 'glutes', 'primary', NULL),
  ('cc5a245c-a38a-41b6-8e72-ef43c16396cf', 'b53168ed-8135-437b-a816-9bd05824b7aa', 'lower_back', 'primary', NULL),
  ('f5667d80-35ce-4c3d-bc10-ef21b997153d', 'b53168ed-8135-437b-a816-9bd05824b7aa', 'hamstrings', 'secondary', 1),
  ('67ed0067-47fe-4713-8edc-c7dac1fd010e', 'b53168ed-8135-437b-a816-9bd05824b7aa', 'quads', 'secondary', 1),
  ('e1c2df0a-0e72-4db7-a6df-d9229e28386a', 'b53168ed-8135-437b-a816-9bd05824b7aa', 'traps', 'secondary', 2),
  -- Sumo deadlift
  ('423726dd-13a5-4b9c-b66d-5a7d40ba8124', 'afe8e911-a1f6-4f9d-96ba-374136aafd79', 'glutes', 'primary', NULL),
  ('a3e8d42f-ee28-4f35-a8c2-31ca8d7b804e', 'afe8e911-a1f6-4f9d-96ba-374136aafd79', 'quads', 'primary', NULL),
  ('6858151b-496c-4513-b95f-93c514e38e18', 'afe8e911-a1f6-4f9d-96ba-374136aafd79', 'adductors', 'secondary', 1),
  ('aacb696d-28c7-4081-85d6-6d0cbd3f886b', 'afe8e911-a1f6-4f9d-96ba-374136aafd79', 'hamstrings', 'secondary', 1),
  ('60587a6a-cf5e-48f4-a664-7b1a5e767cd7', 'afe8e911-a1f6-4f9d-96ba-374136aafd79', 'lower_back', 'secondary', 1),
  ('c9f32ea6-d008-402e-ba05-dcf81d45c1a1', 'afe8e911-a1f6-4f9d-96ba-374136aafd79', 'traps', 'secondary', 2),
  -- Trap bar deadlift
  ('c2eae231-cfca-412c-b441-42880934d698', '41156f85-9773-44da-a59c-64805d5ab03f', 'glutes', 'primary', NULL),
  ('dc77eee0-2ea5-4704-add2-301837428825', '41156f85-9773-44da-a59c-64805d5ab03f', 'quads', 'primary', NULL),
  ('1cccc033-3c01-4512-97d1-dac00bb9cade', '41156f85-9773-44da-a59c-64805d5ab03f', 'hamstrings', 'secondary', 1),
  ('dd9383cc-2c6f-43ad-9e8d-6a1312c67e7b', '41156f85-9773-44da-a59c-64805d5ab03f', 'lower_back', 'secondary', 1),
  ('b518ca27-e082-4bcc-add0-d109be69e00b', '41156f85-9773-44da-a59c-64805d5ab03f', 'traps', 'secondary', 2),
  -- Romanian deadlift
  ('bfbc751a-009c-469e-b4ce-53fe6a1fe11c', 'a449940b-2aeb-4a35-92c0-8ef5395cb9e5', 'glutes', 'primary', NULL),
  ('0db0b5d3-cc4a-4bcf-bc77-44f41720fe25', 'a449940b-2aeb-4a35-92c0-8ef5395cb9e5', 'hamstrings', 'primary', NULL),
  ('bc850392-d89c-4d81-a18f-6b4569d03791', 'a449940b-2aeb-4a35-92c0-8ef5395cb9e5', 'lower_back', 'secondary', 1),
  -- Dumbbell Romanian deadlift
  ('c10d7b6b-31c4-41a9-89ac-fbc18cba9f20', 'a8eadc24-ee09-4755-a090-a7c48f6aed87', 'glutes', 'primary', NULL),
  ('893dd231-3b3f-493b-b048-1044a07d90fe', 'a8eadc24-ee09-4755-a090-a7c48f6aed87', 'hamstrings', 'primary', NULL),
  ('470506df-120b-46bf-9952-12375c83e536', 'a8eadc24-ee09-4755-a090-a7c48f6aed87', 'lower_back', 'secondary', 1),
  -- Back extension
  ('a8983797-0b1b-45a6-a2ae-d82cbd0ca0ac', 'e2e38c50-b619-426d-824c-7b1615365fe1', 'lower_back', 'primary', NULL),
  ('b745fd8e-40ec-47ef-80f2-248b3e1a6a48', 'e2e38c50-b619-426d-824c-7b1615365fe1', 'glutes', 'secondary', 1),
  ('bc7c3600-5c1c-4a1d-ae92-3f260a683abe', 'e2e38c50-b619-426d-824c-7b1615365fe1', 'hamstrings', 'secondary', 1),
  -- Machine back extension
  ('b07a264a-7803-43f6-9a6c-7a874fc9e24d', 'ec14d2c9-404e-425d-9b17-e98f52699834', 'lower_back', 'primary', NULL),
  -- Kettlebell swing
  ('b9141cc4-84ff-4733-b09a-cc1d7ad26df5', '820d3bb8-c601-4a21-b34d-20b36ebf0916', 'glutes', 'primary', NULL),
  ('6a338e42-1d0c-4dda-9d5d-b295914986a9', '820d3bb8-c601-4a21-b34d-20b36ebf0916', 'hamstrings', 'secondary', 1),
  ('4fff4c2b-6748-4fb5-b2c1-d757d370c8ff', '820d3bb8-c601-4a21-b34d-20b36ebf0916', 'lower_back', 'secondary', 2),
  -- Quads, glutes and adductors
  -- Barbell back squat
  ('25a7b544-ad1e-4761-aa35-eda4114010d7', '06e46587-1035-4e0f-85d1-3ca08984176f', 'glutes', 'primary', NULL),
  ('6c1fb999-54c9-4841-92c0-646be41d469a', '06e46587-1035-4e0f-85d1-3ca08984176f', 'quads', 'primary', NULL),
  ('401c7500-beba-4809-ab8a-d1a02831a4ae', '06e46587-1035-4e0f-85d1-3ca08984176f', 'adductors', 'secondary', 1),
  ('63d86348-0e65-484d-b9a5-f41ea7fd0ae3', '06e46587-1035-4e0f-85d1-3ca08984176f', 'lower_back', 'secondary', 2),
  -- Front squat
  ('3042a218-15d3-493c-9252-544c961999a1', 'e78abb9d-8654-492c-8219-e4e2ab240360', 'quads', 'primary', NULL),
  ('f0cf4e34-6500-41f2-890d-86a05058c78c', 'e78abb9d-8654-492c-8219-e4e2ab240360', 'glutes', 'secondary', 1),
  ('b830795c-e10e-4e51-9304-b90717e506df', 'e78abb9d-8654-492c-8219-e4e2ab240360', 'adductors', 'secondary', 2),
  -- Goblet squat
  ('0a943688-de2b-4412-b08c-275bbfaf1467', '28fb8cc0-01a9-4a11-9dbe-477609beabcc', 'quads', 'primary', NULL),
  ('1ac31944-31fb-479a-a784-301910d28545', '28fb8cc0-01a9-4a11-9dbe-477609beabcc', 'glutes', 'secondary', 1),
  ('47668849-fdf6-4e52-8f8c-7412d0efe7af', '28fb8cc0-01a9-4a11-9dbe-477609beabcc', 'adductors', 'secondary', 2),
  -- Hack squat
  ('72102824-9ac6-41a3-a925-a1cabe8d0485', 'ee5854ad-a833-4e18-97ed-34ab499d7468', 'quads', 'primary', NULL),
  ('f6e54858-0253-4317-8f86-dc328ee9f73a', 'ee5854ad-a833-4e18-97ed-34ab499d7468', 'glutes', 'secondary', 1),
  ('66154c8e-f3d9-47b8-8047-433124972a9a', 'ee5854ad-a833-4e18-97ed-34ab499d7468', 'adductors', 'secondary', 2),
  -- Smith machine squat
  ('e7a169c6-b858-4b36-9036-2b05185e893d', '6c191aa7-c9dc-4835-bf87-fd1cf03910a3', 'quads', 'primary', NULL),
  ('c43571c1-00b0-48c6-b68f-8336700dd4f6', '6c191aa7-c9dc-4835-bf87-fd1cf03910a3', 'glutes', 'secondary', 1),
  ('789362f9-529e-49c3-9ca0-1810341bce2f', '6c191aa7-c9dc-4835-bf87-fd1cf03910a3', 'adductors', 'secondary', 2),
  -- Leg press
  ('f1ac5fd9-fb4e-4a36-9b24-d13acf7fed80', 'cb185897-5518-4788-b866-e79788625b72', 'quads', 'primary', NULL),
  ('1cfcee9f-aeed-41ec-a5d4-31113c5672eb', 'cb185897-5518-4788-b866-e79788625b72', 'glutes', 'secondary', 1),
  ('df040da4-2f67-4656-840e-c073f777af9b', 'cb185897-5518-4788-b866-e79788625b72', 'adductors', 'secondary', 2),
  -- Bulgarian split squat
  ('0dd3b08e-44d4-4e59-996b-9522cfe7f3d9', 'bb59dc49-9a93-4bb9-8edd-e08d20a179d8', 'glutes', 'primary', NULL),
  ('2eedb004-f228-452a-9408-997dee8e4dbe', 'bb59dc49-9a93-4bb9-8edd-e08d20a179d8', 'quads', 'primary', NULL),
  ('de20d05b-e1a1-41d8-b680-c9beeb9b4635', 'bb59dc49-9a93-4bb9-8edd-e08d20a179d8', 'adductors', 'secondary', 2),
  -- Dumbbell walking lunge
  ('317b7872-08a9-44b7-93e3-af6e586b8add', '114522f7-7d12-46cc-a2d2-3e5ce23e27d1', 'glutes', 'primary', NULL),
  ('6f1794a2-2b25-4cda-8ca2-23bc784c152a', '114522f7-7d12-46cc-a2d2-3e5ce23e27d1', 'quads', 'primary', NULL),
  ('4133c806-a85c-4393-a577-b6471a2c3534', '114522f7-7d12-46cc-a2d2-3e5ce23e27d1', 'adductors', 'secondary', 2),
  -- Leg extension
  ('7d938d4f-a313-40b5-8496-1efcf4fce171', '8c35c1e2-1a40-46ba-b24f-bd2a3a528296', 'quads', 'primary', NULL),
  -- Barbell hip thrust
  ('af79e182-cd2c-480e-80c2-2f32754714b2', '28472eba-1fb4-4a82-9f28-77c53cdfc0a6', 'glutes', 'primary', NULL),
  ('a2f8258a-b792-4def-9a4e-43f680982b98', '28472eba-1fb4-4a82-9f28-77c53cdfc0a6', 'hamstrings', 'secondary', 2),
  -- Cable glute kickback
  ('88225a6d-ead6-48b2-864a-92c7fa8632e9', '685baa3e-f76b-4865-ac97-a9fcf50519dc', 'glutes', 'primary', NULL),
  -- Hip abduction machine
  ('c45a7bb7-bb3c-4c1d-82d9-3cf60e6c1372', 'e0459789-4bd7-4f58-8d96-32294c625788', 'glutes', 'primary', NULL),
  -- Hip adduction machine
  ('1398212b-ed8a-4adb-aed4-5b973fc6f00e', '7c0331cd-bda2-4268-b594-f3718427a949', 'adductors', 'primary', NULL),
  -- Cable hip adduction
  ('ae82e742-f79c-4232-b750-218cd338ca62', '9aa9a3b7-c5b1-4686-b43d-a020b78297e8', 'adductors', 'primary', NULL),
  -- Hamstrings and calves
  -- Lying leg curl
  ('72cb47ba-894e-42ea-ae22-b38013bbbd1c', '180d3711-8dd5-43e1-89fc-9fc662ab58ec', 'hamstrings', 'primary', NULL),
  -- Seated leg curl
  ('ba55c50c-a151-46bc-b247-535a20a1ec2b', '74b36027-b632-4e41-a324-4eb6a50e2e5b', 'hamstrings', 'primary', NULL),
  -- Standing calf raise
  ('86376450-46c3-40a9-a2de-e34d38457902', '9d2adbda-0912-4adb-841b-73a8ed3676cb', 'calves', 'primary', NULL),
  -- Seated calf raise
  ('ae21db03-463a-42a7-8927-d802c97e69c8', '8666dfad-9d3f-425a-9381-358de0fd33a9', 'calves', 'primary', NULL),
  -- Leg press calf raise
  ('2820d626-9dfd-4d19-9596-cafb4ed516fe', 'f5de1119-c9ca-4d4c-b932-bbc67912f668', 'calves', 'primary', NULL),
  -- Arms
  -- Barbell curl
  ('9cf6050c-26a2-4185-b4b1-4613e9bffa2c', 'f224d1ec-1057-4ab4-a99b-cdce55d02345', 'biceps', 'primary', NULL),
  ('e9ac7825-5090-4683-9283-87f6ba2796d4', 'f224d1ec-1057-4ab4-a99b-cdce55d02345', 'forearms', 'secondary', 2),
  -- EZ-bar curl
  ('6b132258-6311-47f4-b6aa-accdf38718ca', 'e58bd46e-07cc-4e46-9c2c-fd4c0df0eb49', 'biceps', 'primary', NULL),
  ('ff9e630c-e853-4e75-a92b-2041dc0ea6f1', 'e58bd46e-07cc-4e46-9c2c-fd4c0df0eb49', 'forearms', 'secondary', 2),
  -- Dumbbell curl
  ('db2127ab-504d-4432-88b3-452c206aa574', '3bc6015e-d8e2-4412-a58b-c7973b25bf2c', 'biceps', 'primary', NULL),
  ('90b5e9d3-dcad-4665-972a-f4faa09852e5', '3bc6015e-d8e2-4412-a58b-c7973b25bf2c', 'forearms', 'secondary', 2),
  -- Incline dumbbell curl
  ('35d5ccd2-0cba-4a77-b43b-a635d0313952', '606ed9c7-b4f0-4f27-98fc-7de94efc956a', 'biceps', 'primary', NULL),
  ('2a2ea516-1e20-440b-80d1-4f8ba2283340', '606ed9c7-b4f0-4f27-98fc-7de94efc956a', 'forearms', 'secondary', 2),
  -- Hammer curl
  ('38a95a96-71e6-4d36-817a-91ab40345407', '9f69c4e0-1384-4de4-ad71-2d1074c228d9', 'biceps', 'primary', NULL),
  ('76ee1d24-ef68-49ed-a708-7201ca8092e7', '9f69c4e0-1384-4de4-ad71-2d1074c228d9', 'forearms', 'secondary', 1),
  -- Preacher curl
  ('423754c7-5a67-4a25-9659-ec43057ca6f4', 'fda0f4ad-21a7-485c-bbab-dffd86a71d0d', 'biceps', 'primary', NULL),
  ('61686116-bbfb-47a3-9b3d-cdeae704dfe0', 'fda0f4ad-21a7-485c-bbab-dffd86a71d0d', 'forearms', 'secondary', 2),
  -- Cable curl
  ('d0ce5383-0316-4534-9096-79c8c19fbf0d', '99e8758f-3f39-4a02-8c11-2c59db012633', 'biceps', 'primary', NULL),
  ('0a1e0031-af14-4d4f-82ea-610a5130808f', '99e8758f-3f39-4a02-8c11-2c59db012633', 'forearms', 'secondary', 2),
  -- Close-grip bench press
  ('57237701-19c0-44fc-812e-aac97fa86312', '64331a43-20e5-42b4-b35f-956b8d537f0b', 'triceps', 'primary', NULL),
  ('e135aeca-1861-4653-81e4-7bb47aba14e9', '64331a43-20e5-42b4-b35f-956b8d537f0b', 'chest', 'secondary', 1),
  ('dc3c81c4-1202-43dd-af08-a27fd88f9dc5', '64331a43-20e5-42b4-b35f-956b8d537f0b', 'front_delts', 'secondary', 2),
  -- Triceps pushdown
  ('d1cb1a12-6d18-4de1-aaf8-f2554f517cef', 'c3c88f73-4da6-468a-b316-32f3fb766d26', 'triceps', 'primary', NULL),
  -- Overhead cable triceps extension
  ('ecabbfa1-572d-44b4-a460-4cc3864a197d', '23023368-4b68-4b59-bafd-2908e28fde65', 'triceps', 'primary', NULL),
  -- Skull crusher
  ('8b9b0422-16a6-4c57-932a-5d701fe2b9fe', '2b4555df-04d6-4489-bbcb-53c1be6ecaaa', 'triceps', 'primary', NULL),
  -- Dumbbell overhead triceps extension
  ('6f3723b1-5cef-4d54-926b-5a9e78beb1cc', '6e204d9f-f419-4014-9941-8b9db2d3db5b', 'triceps', 'primary', NULL),
  -- Reverse curl
  ('7cc74f6e-0ee9-4043-bf81-35b683bbb085', 'd5c49486-0917-4cbd-be98-a0dc564b935b', 'forearms', 'primary', NULL),
  ('fc0b8ded-5897-4337-b901-fa3b74886787', 'd5c49486-0917-4cbd-be98-a0dc564b935b', 'biceps', 'secondary', 1),
  -- Wrist curl
  ('eb554ed9-f16f-4faf-85df-29d8fac23327', '72515116-d40f-4a52-8ebb-4fcb36df8a97', 'forearms', 'primary', NULL),
  -- Reverse wrist curl
  ('01f7558e-3adb-4ded-8949-1514dc922816', 'cc2141d0-6924-4cc2-96ab-d057d8edd5db', 'forearms', 'primary', NULL),
  -- Abs and obliques
  -- Crunch
  ('7e1d71fb-3a05-40e3-a8ce-e7c64dea0e1c', '2d2e050f-5f61-4bb9-a869-52d17d1d8b29', 'abs', 'primary', NULL),
  -- Cable crunch
  ('c13c2a89-2d59-453c-ae69-c3f747a791c0', '501b4a15-f0b8-4af9-baf3-b40ee4acacdd', 'abs', 'primary', NULL),
  -- Machine crunch
  ('8c427237-bfca-482b-a4f7-2ea839903eeb', '5d798cb6-dc2c-470c-b719-8be0573dd7b2', 'abs', 'primary', NULL),
  -- Hanging leg raise
  ('3d196d42-e99f-4cc2-8267-f9d2acda11fd', '4e5ad9cf-0fad-4dd2-a942-9c53a983a05f', 'abs', 'primary', NULL),
  ('31d295df-6ac7-4437-855c-5554bf46557a', '4e5ad9cf-0fad-4dd2-a942-9c53a983a05f', 'obliques', 'secondary', 2),
  -- Ab wheel rollout
  ('dba67703-e618-4281-aa42-16b469636d38', '051c3f2f-098e-467a-93e8-8203a2151e88', 'abs', 'primary', NULL),
  ('6d84a202-7150-44eb-af4d-d5a1cabac2d1', '051c3f2f-098e-467a-93e8-8203a2151e88', 'obliques', 'secondary', 2),
  -- Cable woodchop
  ('80195310-8d34-4586-8bcb-39481cbf56fb', 'ddccaed8-9d58-4d7b-9469-3623b515bb2e', 'obliques', 'primary', NULL),
  ('a9ab645f-68e2-4f2e-80dc-a5f8c52a96bb', 'ddccaed8-9d58-4d7b-9469-3623b515bb2e', 'abs', 'secondary', 1),
  -- Russian twist
  ('50cbce22-5f29-4ef9-8063-24c5af9b68ba', '006c2926-f903-4e04-93a3-59591044f465', 'obliques', 'primary', NULL),
  ('dda80474-8cdd-4e19-acf8-b2b54e2ef472', '006c2926-f903-4e04-93a3-59591044f465', 'abs', 'secondary', 1),
  -- Dumbbell side bend
  ('5768c28d-740e-433f-91a4-41bf6729052f', 'f07b47d4-2ff3-41d4-afeb-4e4264db387f', 'obliques', 'primary', NULL)
  );
`;

export const migration0002: Migration = { id: 2, name: 'exercise library', sql };
