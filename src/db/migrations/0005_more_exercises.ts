import type { Migration } from './types';

// Never edit this file once it is merged: add a new migration instead. The 160 exercises in
// docs/step-7-exercises.csv, plus Recline curl. Like migration 2, the list is written out in full,
// IDs and times included, so it is identical on every device. It only adds rows: a custom exercise
// with the same name as a new one is left alone, and both are kept.

const sql = `
-- id, name, nicknames, equipment, load type, movement, weight entry, load increment and unit
INSERT INTO exercises
    (id, name, nicknames, equipment, load_type, movement, weight_entry, load_increment,
     load_increment_unit, is_custom, is_archived, created_at, updated_at)
  SELECT column1, column2, column3, column4, column5, column6, column7, column8, column9,
    0, 0, '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'
  FROM (VALUES
  -- Chest
  ('55b9d622-75dc-5e1c-9844-7b9e7ff9b0b9', 'Decline barbell bench press', '["Decline bench"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('39e1b225-115c-5c29-809e-d9aa027dee91', 'Decline dumbbell bench press', '["Decline DB press"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('6e6594e6-68f4-50ca-ad81-6826ce68fd96', 'Smith machine bench press', '["Smith bench"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('0fd095e6-f256-5a29-a312-6ae4b4e56e37', 'Incline machine chest press', '["Incline chest press machine","Plate-loaded incline press"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('86916772-c96d-56b3-a774-b4a3d2e9486f', 'Decline machine chest press', '["Decline chest press machine"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('7969af68-6ad3-537e-9d00-1488b87c4ade', 'Cable chest press', '["Standing cable press"]', 'cable', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('b8d95d47-db72-54cc-b376-28c819c4acf6', 'Dumbbell floor press', '["DB floor press"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('df702b61-ae7b-5580-84f9-8a5b56a47fce', 'Barbell floor press', '["Floor press"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('998b541e-9292-5817-a47c-896076f6a35d', 'Paused bench press', '["Pause bench"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('52f80b11-f7b6-5065-b391-178144b8e75d', 'Low-to-high cable fly', '["Low cable fly","Upper chest cable fly"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('e407bfa6-4840-55e5-9993-2dfb2c8222fa', 'High-to-low cable fly', '["High cable fly","Lower chest cable fly"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('cfc164f4-b295-5593-b5b3-3b20d99987aa', 'Seated cable fly', '["Seated cable flye"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('9d73baf3-88cc-5f42-bef4-4502cf3a8635', 'Incline dumbbell fly', '["Incline DB fly"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('8e32f19e-85b9-5503-a4a8-3445655c85fa', 'Dumbbell pullover', '["DB pullover"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('171eed04-e0be-5d46-964c-13830214e64b', 'Deficit push-up', '["Deep push-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('7c296e1d-be37-51aa-b77d-aa526a905327', 'Incline push-up', '["Hands-elevated push-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('d44781d3-83f2-5742-9d03-ee75f486f450', 'Decline push-up', '["Feet-elevated push-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('77ada831-1bda-5952-a921-975a091097f0', 'Diamond push-up', '["Close-grip push-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('f5a0526c-9e89-5b24-a08a-a5a07fe386f3', 'Machine dip', '["Seated dip machine"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  -- Shoulders and traps
  ('91494324-7f7d-5052-8e5b-a1dd836cc6f1', 'Seated barbell shoulder press', '["Seated overhead press"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('7045cf03-1bce-5b0f-b098-2b3968a6278b', 'Smith machine shoulder press', '["Smith overhead press"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('1f9b0640-7613-5a96-b915-ddf7deacaffa', 'Arnold press', '["Dumbbell Arnold press"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('d76be0fe-76d8-5d9d-a5a1-4b015d2f20bb', 'Push press', '["Barbell push press"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('ec3a0046-a58d-58c4-af19-4f4db8470cb4', 'Landmine press', '["Single-arm landmine press"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('9a949a63-71ae-5e89-909f-d676bbae5d67', 'Kettlebell overhead press', '["KB press"]', 'kettlebell', 'external', 'compound', 'total', 10, 'lb'),
  ('ab526688-c7ce-56e4-bf4f-9c1ec619fd09', 'Pike push-up', '["Pike press"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('07e5ad22-c3fe-50be-9f60-262452f58acb', 'Handstand push-up', '["HSPU"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('420a5e17-c123-542b-9419-35d004d3ee69', 'Dumbbell front raise', '["DB front raise"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('34a7c569-2e1a-535d-82f7-219b2dd77630', 'Cable front raise', '["Rope front raise"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('5ebacc26-78a7-5472-b009-57d4f2a66b2d', 'Behind-the-back cable lateral raise', '["Cuffed cable lateral raise"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('a2f2d8d5-0a1e-5197-8a8f-7046dc266e29', 'Cable Y-raise', '["Y-raise"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('8a8e5b5f-3826-553a-a2fe-a9330ad61133', 'Lean-away dumbbell lateral raise', '["Leaning lateral raise"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('7fa710c4-8c14-563a-8c08-9f963062ebf6', 'Seated dumbbell lateral raise', '["Seated DB lateral raise"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('8ab13e56-2b49-50ce-93b2-d57606233cac', 'Lying dumbbell lateral raise', '["Side-lying lateral raise","Incline lateral raise"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('a6101ff4-0f50-57cd-8fa0-d173c9d3454b', 'Cable upright row', '["Rope upright row"]', 'cable', 'external', 'compound', 'total', 5, 'lb'),
  ('22236ce7-5737-533b-94a9-2eccaf6bfb24', 'Cable rear delt fly', '["Reverse cable crossover","Cable reverse fly"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('62ddfdd7-06d7-56ed-988a-0194becbd4bd', 'Rear delt row', '["Dumbbell rear delt row"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('461ba80b-8f32-59ae-9d78-24c84fa33458', 'Band pull-apart', '["Pull-apart"]', 'band', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('09b4bfcd-3836-51b9-8987-a465f4ff1fca', 'Smith machine shrug', '["Smith shrug"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('83c15418-6165-53cf-9ac2-5090777d4ebd', 'Cable shrug', '["Low cable shrug"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('2f3a8f61-b95f-55e7-8b1f-7e45c2daad7c', 'Machine shrug', '["Shrug machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('5712590a-0824-5111-990a-866137a5b37d', 'Trap bar shrug', '["Hex bar shrug"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  -- Back
  ('2e375ddb-f570-5115-b7c9-57ce3e8b14cb', 'Neutral-grip pull-up', '["Hammer-grip pull-up","Parallel-grip pull-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('63de916b-4cc4-57b1-b59e-d1a41f2b3d75', 'Wide-grip pull-up', '["Wide pull-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('95c467b4-2667-5f99-9d07-39ac195721ec', 'Underhand lat pulldown', '["Reverse-grip pulldown","Supinated pulldown"]', 'cable', 'external', 'compound', 'total', 10, 'lb'),
  ('5245b1e1-c2cd-50c2-b576-bfe4eb37366a', 'Single-arm lat pulldown', '["One-arm pulldown","Half-kneeling pulldown"]', 'cable', 'external', 'compound', 'total', 5, 'lb'),
  ('ebf6cbd7-6bc9-5936-8e2b-b6eac1de6311', 'Machine lat pulldown', '["Plate-loaded pulldown","Iso-lateral pulldown"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('3bceeb36-5510-5d19-8733-2a615e996ed5', 'Pullover machine', '["Machine pullover"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('ba899eb4-4c8a-5923-b0c7-238b926261bd', 'Pendlay row', '["Dead-stop row"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('0023f38d-d483-517b-9c8e-c0efd36f37b2', 'Yates row', '["Underhand barbell row"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('fe2f6ba1-5ffc-51ba-a5a4-3d3656120d4d', 'Meadows row', '["Landmine single-arm row"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('dcc4f4ed-f8d7-5a14-ae11-b3c0e4df1d48', 'Barbell seal row', '["Bench pull"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('d1445417-d8f6-5cac-a282-2769c717af3e', 'Smith machine row', '["Smith row"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('3562c016-c690-5aaf-9a2c-450cea1341ff', 'Chest-supported T-bar row', '["T-bar row machine"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('dc90eebb-9d2c-587e-80ac-2547b01bc6d4', 'High row machine', '["Iso-lateral high row"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('0c5db396-e205-50c4-ad8a-f5bda56bf0fe', 'Wide-grip seated cable row', '["Wide cable row","Upper back row"]', 'cable', 'external', 'compound', 'total', 10, 'lb'),
  ('a68b69d0-cabd-50ad-ba1b-d9e1577ca330', 'Single-arm cable row', '["One-arm cable row"]', 'cable', 'external', 'compound', 'total', 5, 'lb'),
  ('d0160966-ca76-5219-987c-4fe20ac127dd', 'Kelso shrug', '["Chest-supported shrug","Scapular row"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('d3dc20d2-16a0-548d-919f-ed2e1622251d', 'Muscle-up', '["Bar muscle-up"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  -- Hinges and lower back
  ('98ec61a9-6ac4-54f9-b381-b2c5bfb366e6', 'Rack pull', '["Block pull"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('7e7f5658-adde-5c78-9675-e35cfc374a89', 'Deficit deadlift', '["Deficit pull"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('0a2c9983-7874-5667-9a23-c67c2dee0133', 'Paused deadlift', '["Pause deadlift"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('5f76bfd4-4e1d-579b-891f-633f08147cb0', 'Stiff-leg deadlift', '["SLDL","Straight-leg deadlift"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('dced35a3-4891-5d47-8421-41627286ab46', 'Smith machine Romanian deadlift', '["Smith RDL"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('c7a0edfc-bb2e-5a3e-ade2-17243356defb', 'Single-leg Romanian deadlift', '["Single-leg RDL","One-leg RDL"]', 'dumbbell', 'external', 'compound', 'total', 5, 'lb'),
  ('f8450f04-425b-53de-9bd4-7527d032281d', 'Good morning', '["Barbell good morning"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('762b21fd-a221-550d-b502-67fc0c360030', 'Cable pull-through', '["Rope pull-through"]', 'cable', 'external', 'compound', 'total', 5, 'lb'),
  ('1ebb9bbf-c490-5321-a4ac-a5cca71c3a28', 'Reverse hyperextension', '["Reverse hyper"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('11526c5e-b568-5e2d-9f61-786a557b0c03', 'Glute-focused back extension', '["Rounded-back extension","Glute hyperextension"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('782076c2-3b0c-5dd1-9556-a5708866f717', 'Power clean', '["Barbell power clean"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('5f9ef57d-669e-54a1-ab92-a7cc38dab636', 'Hang clean', '["Hang power clean"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('c626a763-2129-5113-98bf-20121dbf565a', 'Clean and jerk', '["C&J"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('6f06a1af-79be-57df-a40a-fffd2a9e3a3c', 'Snatch', '["Barbell snatch"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  -- Quads and glutes
  ('36e34ab4-d9b0-5f07-add4-435c3f6db019', 'Low-bar back squat', '["Low-bar squat"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('e7852816-4d4a-5dc2-925e-34221afd6514', 'Paused squat', '["Pause squat"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('26eb655c-ffd1-56df-a66f-6882df12a897', 'Box squat', '["Barbell box squat"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('2ac50445-b742-5adb-83fc-81c8b85695db', 'Safety bar squat', '["SSB squat"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('e83ca181-e794-5dc9-be57-d9053852c959', 'Zercher squat', '["Zercher"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('f176f262-5764-51ca-9494-2b208aaddd86', 'Pendulum squat', '["Pendulum squat machine"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('1dfbe34a-c5d5-56d8-b8c7-ad82b9011364', 'Belt squat', '["Belt squat machine"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('237469d2-4721-5f79-a9b3-915bbff9d9d8', 'V-squat', '["V-squat machine","Power squat machine"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('175997ef-dbea-5cbe-9b54-b5539e5f194e', 'Single-leg press', '["Unilateral leg press"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('6a4b302b-d0b9-5325-88c8-3375e988db3f', 'Horizontal leg press', '["Seated leg press"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('7fc31519-c3ab-57cf-ba9b-ce1d3f9c80d6', 'Bodyweight squat', '["Air squat"]', 'bodyweight', 'bodyweight', 'compound', 'total', NULL, NULL),
  ('515f4084-778c-59e3-bbaf-cebbc3e3c813', 'Sissy squat', '["Weighted sissy squat"]', 'bodyweight', 'bodyweight', 'isolation', 'total', 5, 'lb'),
  ('fecadd55-370f-5986-9377-ca69eea252b6', 'Reverse Nordic curl', '["Reverse Nordic"]', 'bodyweight', 'bodyweight', 'isolation', 'total', 5, 'lb'),
  ('feb25476-f4e5-5900-8560-ea654abd1180', 'Pistol squat', '["One-leg squat"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('294e90ab-70e6-5135-90eb-bbb09fe96301', 'Single-leg extension', '["Unilateral leg extension"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('b9f905f7-0faa-513d-991e-7f10d5b06eb4', 'Smith machine Bulgarian split squat', '["Smith split squat"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('3613b5a4-0e1e-5442-a62b-a34c1bb429c6', 'Barbell Bulgarian split squat', '["Barbell BSS"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('ba31425f-d0ec-5555-932a-dd39bcdeee78', 'Split squat', '["Static lunge","Dumbbell split squat"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('ab11edd4-2267-50f3-869e-4388b3004416', 'Dumbbell reverse lunge', '["Reverse lunge"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('9d99968e-02f3-5ecf-b1ee-883b6c5e92d2', 'Barbell lunge', '["Barbell walking lunge"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('3686d80a-74d7-51d5-8f18-a5ab6d85da83', 'Smith machine lunge', '["Smith reverse lunge"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('f9a5aaab-6846-5923-b357-6965ccc2ddf8', 'Dumbbell step-up', '["Step-up"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('d8dce433-5a77-569e-962d-10ca38e236de', 'Curtsy lunge', '["Dumbbell curtsy lunge"]', 'dumbbell', 'external', 'compound', 'per_hand', 5, 'lb'),
  ('405155e5-7a12-50f7-9bc4-2e26e16ed00b', 'Machine hip thrust', '["Hip thrust machine","Glute drive"]', 'machine', 'external', 'compound', 'total', 10, 'lb'),
  ('baa70c15-4be7-5133-b073-2691bcfd29b0', 'Smith machine hip thrust', '["Smith hip thrust"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('8332e2a4-6952-5a72-9c9b-90aeeeb7e7ae', 'Single-leg hip thrust', '["One-leg hip thrust"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('5358c881-2db7-527c-b0b8-a8a9d62c2755', 'Barbell glute bridge', '["Glute bridge"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('7b4db387-4964-59f4-b1b9-f966f68697ea', 'Machine glute kickback', '["Glute kickback machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('c05d0c89-c9b0-5d87-8e97-9fd81805ba2f', 'Cable hip abduction', '["Standing cable abduction"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('83892939-4949-56fc-b6b6-809cf2279c85', 'Copenhagen adduction', '["Copenhagen raise"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  -- Hamstrings and calves
  ('1f77ddf9-ab0f-503b-9e22-ea2f77cf8f72', 'Standing leg curl', '["Single-leg curl"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('33c50880-0b18-5a27-a8c2-2047757d8296', 'Nordic hamstring curl', '["Nordic curl","Nordics"]', 'bodyweight', 'bodyweight', 'isolation', 'total', 5, 'lb'),
  ('0a4da077-d17c-5ae8-b681-3baa98a92ead', 'Glute-ham raise', '["GHR"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  ('08a4f081-e6ef-5932-8f02-54c2c53703a8', 'Stability ball leg curl', '["Swiss ball leg curl","Slider leg curl"]', 'other', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('c522c07c-19b7-59b4-b79e-cb63e0848035', 'Smith machine calf raise', '["Smith calf raise"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('3278c8c4-85dc-5f74-93e4-2815ca184ef6', 'Single-leg calf raise', '["One-leg calf raise","Dumbbell calf raise"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('e4735ccb-ad47-50bb-a27d-5bca125a2c68', 'Donkey calf raise', '["Donkey raise"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('54998ec7-99ff-51af-8142-e425c33ef1c2', 'Bodyweight calf raise', '["Calf raise"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  -- Biceps and forearms
  ('9be5ba49-f3e5-5e10-94d5-cdd5a1fe47c4', 'Bayesian cable curl', '["Bayesian curl","Behind-the-back cable curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('11fa4b06-a242-57c4-8267-b587f3518468', 'Lying cable curl', '["Lying-down cable curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('47888ef2-4270-59f0-9700-258b2fe2bd9c', 'Lying dumbbell curl', '["Flat bench curl","Supine curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('cc58678e-1d19-5983-88be-c95b7ff91a47', 'Dumbbell preacher curl', '["DB preacher curl","One-arm preacher curl"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('cd496fb2-bb7f-535c-83ae-0e8f82f7b4df', 'Machine preacher curl', '["Preacher curl machine"]', 'machine', 'external', 'isolation', 'total', 5, 'lb'),
  ('8346215a-1375-5861-ac83-e1f272885dd1', 'Cable preacher curl', '["Preacher cable curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('ef5f4a73-a6f2-5821-8cb4-be22e58d53a5', 'Machine biceps curl', '["Bicep curl machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('5b89ab23-ec46-593d-90b0-37241db030b9', 'Spider curl', '["Prone incline curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('80e1b15c-b933-5d2d-aab6-4a151968314e', 'Concentration curl', '["Seated concentration curl"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('55f34685-563c-5fe9-b48a-d0648be2ef13', 'Drag curl', '["Barbell drag curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('7091fd87-10c0-518c-8618-5f4665cc57b7', 'High cable curl', '["Overhead cable curl"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('882d90a0-b784-5820-8c93-3957d0e39c23', 'Seated dumbbell curl', '["Seated DB curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('b1f98582-c4a5-5996-81e1-043a8ad22937', 'Zottman curl', '["Dumbbell Zottman curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('9e3db074-9869-562a-9768-43323a0c5b99', 'Rope hammer curl', '["Cable hammer curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('06d911c5-9bbd-5073-b190-3f08130cd580', 'Cross-body hammer curl', '["Pinwheel curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('9a5f2bb7-bf84-5bd8-b114-3892fcb74ce3', 'Preacher hammer curl', '["Hammer preacher curl"]', 'dumbbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('cd130301-6505-54c6-ba4f-f9b38c0d13ac', 'Incline hammer curl', '["Incline neutral-grip curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('bee3e5d0-2be5-564a-82af-e7eda1b65915', 'Cable reverse curl', '["Reverse cable curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('35cc92d1-8aa6-5e11-a735-0e912cc24f5a', 'Dumbbell wrist curl', '["DB wrist curl"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('f5608e48-e9dd-527f-9d42-ee1851bcbbf4', 'Cable wrist curl', '["Low cable wrist curl"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('9f579fde-24f5-5d95-aff0-09944febd3cd', 'Behind-the-back wrist curl', '["Standing barbell wrist curl"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('da852157-b150-5e28-8093-9d334dfb02a6', 'Wrist roller', '["Forearm roller"]', 'other', 'external', 'isolation', 'total', 5, 'lb'),
  ('81c1aa4e-f24d-4f61-93af-2a133dd2b18d', 'Recline curl', '[]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  -- Triceps
  ('f49971fd-35cd-52e6-bee1-dc46a0dd4798', 'Straight-bar triceps pushdown', '["Bar pushdown","Triceps pressdown","V-bar pushdown"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('c35c46c2-5484-5420-a40e-7abf36d4321a', 'Single-arm triceps pushdown', '["One-arm pushdown"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('4ba7ebba-75ce-5da1-8ea6-73426fd0ce64', 'Reverse-grip triceps pushdown', '["Underhand pushdown"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('3cf727be-dc64-5bf0-8735-4d61019d3072', 'Single-arm overhead cable extension', '["One-arm overhead cable extension"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('d16432a2-6708-57a3-a390-3d0d49e3745b', 'Katana triceps extension', '["Cable katana extension"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('e6764976-4056-5bc0-ab4b-8c6f9f8ce08a', 'Cross-body cable triceps extension', '["Cross-cable triceps extension"]', 'cable', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('5fef4d94-dcea-5c44-ac41-426a6c348e6f', 'Cable triceps kickback', '["Cable tricep kickback"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('426f5feb-4c9e-5f0a-a5a9-8b18aa31346f', 'Dumbbell triceps kickback', '["DB kickback"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('a8c10826-6458-5ea9-9fc2-d11246a7d17a', 'Dumbbell skull crusher', '["DB skull crusher","Lying dumbbell triceps extension"]', 'dumbbell', 'external', 'isolation', 'per_hand', 5, 'lb'),
  ('23888521-0fde-58fe-ab92-270e10bac1aa', 'EZ-bar overhead triceps extension', '["Overhead EZ-bar extension"]', 'barbell', 'external', 'isolation', 'total', 5, 'lb'),
  ('a6df59de-f3a4-52eb-ac92-3c96f68eace8', 'Machine triceps extension', '["Triceps extension machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb'),
  ('dfb5280a-a013-5336-8ed9-ce7b87a4d8cb', 'JM press', '["Barbell JM press"]', 'barbell', 'external', 'compound', 'total', 5, 'lb'),
  ('2695d79c-81e6-5256-998c-0effceae961f', 'Smith machine JM press', '["Smith JM press"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('e74a0522-0557-502d-8dfc-fbc05070c83a', 'Smith machine close-grip bench press', '["Smith close-grip bench"]', 'machine', 'external', 'compound', 'total', 5, 'lb'),
  ('26e2ee2b-1879-59c4-8870-1446655188d5', 'Bench dip', '["Chair dip"]', 'bodyweight', 'bodyweight', 'compound', 'total', 5, 'lb'),
  -- Abs and obliques
  ('7340d5fa-802f-5d91-82eb-d4e4a939f7fb', 'Sit-up', '[]', 'bodyweight', 'bodyweight', 'isolation', 'total', 5, 'lb'),
  ('5e3a48d9-5ce3-50a0-8c1d-aeaf12a8f3d4', 'Decline crunch', '["Decline sit-up","Weighted decline crunch"]', 'bodyweight', 'bodyweight', 'isolation', 'total', 5, 'lb'),
  ('edb83d7b-4447-5c18-baa0-62e51b76fc45', 'Reverse crunch', '["Lying reverse crunch"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('c7cabf60-cfb8-52be-81ed-599173ab44af', 'Captain''s chair leg raise', '["Captain''s chair knee raise","Roman chair leg raise"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('c37ea790-2601-5e24-a137-02a9fb73ebb8', 'Lying leg raise', '["Floor leg raise"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('29a10ffe-cb14-50aa-873a-0d2abf0ea403', 'Bicycle crunch', '["Bicycles"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('0bf8239f-76b4-53df-a4d7-0879a0e5fbed', 'V-up', '["Jackknife"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('c20e16a8-f2bd-5a46-8eee-60ef431daa74', 'Dragon flag', '["Dragon flags"]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('841e7bbc-2dec-5a13-8906-2a9614ba1c16', 'Dead bug', '[]', 'bodyweight', 'bodyweight', 'isolation', 'total', NULL, NULL),
  ('8dc162a6-04af-5090-8c80-4e17ebf3e391', 'Pallof press', '["Anti-rotation press"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('5965fc31-aee0-5fdb-92a6-e50e9bad7e3d', 'Cable side bend', '["Low cable side bend"]', 'cable', 'external', 'isolation', 'total', 5, 'lb'),
  ('25a8b74c-653e-5638-a6a9-065057f557a3', 'Machine torso rotation', '["Rotary torso machine"]', 'machine', 'external', 'isolation', 'total', 10, 'lb')
  );

-- id, exercise, muscle, role, level
INSERT INTO exercise_muscles
    (id, exercise_id, muscle_key, role, level, created_at, updated_at)
  SELECT column1, column2, column3, column4, column5,
    '2026-12-25T00:00:00.000Z', '2026-12-25T00:00:00.000Z'
  FROM (VALUES
  -- Decline barbell bench press
  ('8992fa93-fe37-422b-bf77-5931ccb4f3be', '55b9d622-75dc-5e1c-9844-7b9e7ff9b0b9', 'chest', 'primary', NULL),
  ('434774de-11c2-4451-a90c-f4822c1bf920', '55b9d622-75dc-5e1c-9844-7b9e7ff9b0b9', 'triceps', 'secondary', 1),
  ('620815bc-ab4a-43d4-a2c9-81ce9e0d7cda', '55b9d622-75dc-5e1c-9844-7b9e7ff9b0b9', 'front_delts', 'secondary', 2),
  -- Decline dumbbell bench press
  ('fcdc7961-22c0-4ebd-b122-122b0382ac51', '39e1b225-115c-5c29-809e-d9aa027dee91', 'chest', 'primary', NULL),
  ('acc7fb27-807b-4884-aa6b-f678b8c3caed', '39e1b225-115c-5c29-809e-d9aa027dee91', 'triceps', 'secondary', 1),
  ('111f80d2-fb5a-49ba-b9c9-59d5e031fb14', '39e1b225-115c-5c29-809e-d9aa027dee91', 'front_delts', 'secondary', 2),
  -- Smith machine bench press
  ('0e7f9c50-c564-4d51-a24c-7c96dfcf3f11', '6e6594e6-68f4-50ca-ad81-6826ce68fd96', 'chest', 'primary', NULL),
  ('bccc3941-ddcd-4697-8f44-75beb04c8c26', '6e6594e6-68f4-50ca-ad81-6826ce68fd96', 'front_delts', 'secondary', 1),
  ('08f8ddb5-b975-4afc-a1f2-1dc1ad915aa2', '6e6594e6-68f4-50ca-ad81-6826ce68fd96', 'triceps', 'secondary', 1),
  -- Incline machine chest press
  ('56ecb92c-a11a-4d86-b52b-b1e986d91600', '0fd095e6-f256-5a29-a312-6ae4b4e56e37', 'chest', 'primary', NULL),
  ('7063ed38-1060-4734-983e-69b5f0adcae2', '0fd095e6-f256-5a29-a312-6ae4b4e56e37', 'front_delts', 'secondary', 1),
  ('44784257-7651-4321-a732-0c369cc7b7fb', '0fd095e6-f256-5a29-a312-6ae4b4e56e37', 'triceps', 'secondary', 1),
  -- Decline machine chest press
  ('98edd50d-abe4-435c-b8b7-508be9f3bffb', '86916772-c96d-56b3-a774-b4a3d2e9486f', 'chest', 'primary', NULL),
  ('4a909857-ee5f-4148-8bc2-8daedbc1c458', '86916772-c96d-56b3-a774-b4a3d2e9486f', 'triceps', 'secondary', 1),
  ('72a5712f-cdb6-4659-8739-cd672943fd5b', '86916772-c96d-56b3-a774-b4a3d2e9486f', 'front_delts', 'secondary', 2),
  -- Cable chest press
  ('50c7a097-d074-4215-bc5d-3e73f36a8686', '7969af68-6ad3-537e-9d00-1488b87c4ade', 'chest', 'primary', NULL),
  ('74f8e4e8-0008-42bb-b6c4-86501831e3d9', '7969af68-6ad3-537e-9d00-1488b87c4ade', 'front_delts', 'secondary', 1),
  ('5c57def9-6ef5-4100-b57f-de0872dcef0c', '7969af68-6ad3-537e-9d00-1488b87c4ade', 'triceps', 'secondary', 1),
  -- Dumbbell floor press
  ('358291cf-9dc3-42ac-b84e-90d3762b95d1', 'b8d95d47-db72-54cc-b376-28c819c4acf6', 'chest', 'primary', NULL),
  ('8a77e4fe-90cb-44bd-95d6-4bdb6c878ac9', 'b8d95d47-db72-54cc-b376-28c819c4acf6', 'triceps', 'primary', NULL),
  ('f341e61b-2d85-4198-b6f9-44d4a1de2b72', 'b8d95d47-db72-54cc-b376-28c819c4acf6', 'front_delts', 'secondary', 2),
  -- Barbell floor press
  ('5f859c89-086d-4186-9b6e-5ccd9e3b2ca0', 'df702b61-ae7b-5580-84f9-8a5b56a47fce', 'chest', 'primary', NULL),
  ('870e7525-810a-484d-a5c0-506e7859d6e2', 'df702b61-ae7b-5580-84f9-8a5b56a47fce', 'triceps', 'primary', NULL),
  ('2eb12944-1614-476f-a9c7-51516b6252ba', 'df702b61-ae7b-5580-84f9-8a5b56a47fce', 'front_delts', 'secondary', 2),
  -- Paused bench press
  ('a024f4f6-5f73-4aea-8e54-acdef9eefe39', '998b541e-9292-5817-a47c-896076f6a35d', 'chest', 'primary', NULL),
  ('909b99b7-6118-4834-91f0-1bbb6f98a323', '998b541e-9292-5817-a47c-896076f6a35d', 'front_delts', 'secondary', 1),
  ('a1fc818b-0de6-48a0-9cde-7340b1494ec5', '998b541e-9292-5817-a47c-896076f6a35d', 'triceps', 'secondary', 1),
  -- Low-to-high cable fly
  ('6642b041-bfb1-45ec-8d7d-b31b7472eb62', '52f80b11-f7b6-5065-b391-178144b8e75d', 'chest', 'primary', NULL),
  ('1109b74e-da1b-4626-bf80-3652dde2780b', '52f80b11-f7b6-5065-b391-178144b8e75d', 'front_delts', 'secondary', 1),
  -- High-to-low cable fly
  ('3407f045-5434-4115-a8eb-d3e2bac3966e', 'e407bfa6-4840-55e5-9993-2dfb2c8222fa', 'chest', 'primary', NULL),
  ('58e141ae-f2b0-4e35-9d05-05469c6c23d7', 'e407bfa6-4840-55e5-9993-2dfb2c8222fa', 'front_delts', 'secondary', 2),
  -- Seated cable fly
  ('8e210e79-efae-433d-907e-0089ba9debe2', 'cfc164f4-b295-5593-b5b3-3b20d99987aa', 'chest', 'primary', NULL),
  ('13fadc29-7a4c-4e9a-883e-7d795cb80cbf', 'cfc164f4-b295-5593-b5b3-3b20d99987aa', 'front_delts', 'secondary', 2),
  -- Incline dumbbell fly
  ('e7f046ad-2f06-49be-a7d7-d864f6b8638d', '9d73baf3-88cc-5f42-bef4-4502cf3a8635', 'chest', 'primary', NULL),
  ('2a1f022f-91ae-4e74-bef3-69e9ce1f4185', '9d73baf3-88cc-5f42-bef4-4502cf3a8635', 'front_delts', 'secondary', 2),
  -- Dumbbell pullover
  ('958af8bd-f7bd-4f87-a221-82714e29948d', '8e32f19e-85b9-5503-a4a8-3445655c85fa', 'chest', 'primary', NULL),
  ('66cf794b-46d3-4ddf-8557-d9f4635724b2', '8e32f19e-85b9-5503-a4a8-3445655c85fa', 'lats', 'primary', NULL),
  -- Deficit push-up
  ('905c673d-dbfb-496c-b59e-464f2127b480', '171eed04-e0be-5d46-964c-13830214e64b', 'chest', 'primary', NULL),
  ('717e3849-9b2f-45f5-a42e-50b5d0c811ae', '171eed04-e0be-5d46-964c-13830214e64b', 'front_delts', 'secondary', 1),
  ('ceefb4fc-d868-4253-baff-dd33182cf6fc', '171eed04-e0be-5d46-964c-13830214e64b', 'triceps', 'secondary', 1),
  -- Incline push-up
  ('d1f3ec93-3c06-48dc-a361-74b8ff8fb37a', '7c296e1d-be37-51aa-b77d-aa526a905327', 'chest', 'primary', NULL),
  ('7c4ccd76-848f-428a-93ae-a47c8ac99921', '7c296e1d-be37-51aa-b77d-aa526a905327', 'triceps', 'secondary', 1),
  ('e8e531ee-718b-40f5-b177-3da3eb7db7e7', '7c296e1d-be37-51aa-b77d-aa526a905327', 'front_delts', 'secondary', 2),
  -- Decline push-up
  ('071fe1f1-d7f1-4e40-8c79-2a401922a844', 'd44781d3-83f2-5742-9d03-ee75f486f450', 'chest', 'primary', NULL),
  ('56aef415-8205-420c-a48a-2d2917ffd331', 'd44781d3-83f2-5742-9d03-ee75f486f450', 'front_delts', 'secondary', 1),
  ('5013bb4e-878d-425b-a55b-fbcf1b441d0b', 'd44781d3-83f2-5742-9d03-ee75f486f450', 'triceps', 'secondary', 1),
  -- Diamond push-up
  ('d6c2115b-e1e3-4b13-8242-f6ac875d7211', '77ada831-1bda-5952-a921-975a091097f0', 'triceps', 'primary', NULL),
  ('72f88049-b3a2-445e-9fb9-6fa64ed3232d', '77ada831-1bda-5952-a921-975a091097f0', 'chest', 'primary', NULL),
  ('209a6043-6012-4feb-901b-1ec457edd4c4', '77ada831-1bda-5952-a921-975a091097f0', 'front_delts', 'secondary', 2),
  -- Machine dip
  ('54545d1a-e77b-4e36-9eae-d90d77f3c02f', 'f5a0526c-9e89-5b24-a08a-a5a07fe386f3', 'triceps', 'primary', NULL),
  ('f6c2c8ad-f57b-4ab4-8dd1-9e4681f2a52f', 'f5a0526c-9e89-5b24-a08a-a5a07fe386f3', 'chest', 'primary', NULL),
  ('e28e7e34-77e7-4a0c-9f88-1fb1e77352e9', 'f5a0526c-9e89-5b24-a08a-a5a07fe386f3', 'front_delts', 'secondary', 2),
  -- Seated barbell shoulder press
  ('d8bdd9bb-b679-4392-8da1-b661abe71d89', '91494324-7f7d-5052-8e5b-a1dd836cc6f1', 'front_delts', 'primary', NULL),
  ('843385b2-e9f3-4edf-b53e-2b05eb42a612', '91494324-7f7d-5052-8e5b-a1dd836cc6f1', 'side_delts', 'secondary', 1),
  ('8df85b84-1ba4-4d84-9b84-476af6783e36', '91494324-7f7d-5052-8e5b-a1dd836cc6f1', 'triceps', 'secondary', 1),
  -- Smith machine shoulder press
  ('54ca0e60-365b-4e35-ac58-b627198eeefb', '7045cf03-1bce-5b0f-b098-2b3968a6278b', 'front_delts', 'primary', NULL),
  ('b3146383-1b73-4343-b503-829c40ddad80', '7045cf03-1bce-5b0f-b098-2b3968a6278b', 'side_delts', 'secondary', 1),
  ('f5cb8e4c-ce73-446c-90cd-cbd9ea7d3e68', '7045cf03-1bce-5b0f-b098-2b3968a6278b', 'triceps', 'secondary', 1),
  -- Arnold press
  ('a7b5e8d4-8755-4122-b013-3fec5cde1647', '1f9b0640-7613-5a96-b915-ddf7deacaffa', 'front_delts', 'primary', NULL),
  ('c63ee13f-4013-4313-adc9-02e37238868b', '1f9b0640-7613-5a96-b915-ddf7deacaffa', 'side_delts', 'secondary', 1),
  ('57b7dacd-0025-4a65-8e52-9e75877f3f4c', '1f9b0640-7613-5a96-b915-ddf7deacaffa', 'triceps', 'secondary', 1),
  -- Push press
  ('79b37ac4-7407-4817-9c76-b491bdfee663', 'd76be0fe-76d8-5d9d-a5a1-4b015d2f20bb', 'front_delts', 'primary', NULL),
  ('174772f8-9cb8-4403-97e3-22b931629ae2', 'd76be0fe-76d8-5d9d-a5a1-4b015d2f20bb', 'side_delts', 'secondary', 1),
  ('2f8a7991-04e8-40b7-a8fb-a33bbe382717', 'd76be0fe-76d8-5d9d-a5a1-4b015d2f20bb', 'triceps', 'secondary', 1),
  ('d9237782-d860-40bb-ae50-ac1cd808a236', 'd76be0fe-76d8-5d9d-a5a1-4b015d2f20bb', 'quads', 'secondary', 2),
  -- Landmine press
  ('8a4927bd-888e-40fc-aa31-4180b2c60724', 'ec3a0046-a58d-58c4-af19-4f4db8470cb4', 'front_delts', 'primary', NULL),
  ('7a077050-bc25-4369-973f-69b46a01436c', 'ec3a0046-a58d-58c4-af19-4f4db8470cb4', 'chest', 'secondary', 1),
  ('9de11cb2-9c6f-468e-9a51-50fc9f91c27a', 'ec3a0046-a58d-58c4-af19-4f4db8470cb4', 'triceps', 'secondary', 1),
  -- Kettlebell overhead press
  ('45bd469a-4c19-4929-a4df-8f4a22afa6fe', '9a949a63-71ae-5e89-909f-d676bbae5d67', 'front_delts', 'primary', NULL),
  ('ec9a8a00-6655-4cfa-822f-2694c32ef1af', '9a949a63-71ae-5e89-909f-d676bbae5d67', 'side_delts', 'secondary', 1),
  ('e4329f30-7cf7-44b6-921b-4e2e78e71517', '9a949a63-71ae-5e89-909f-d676bbae5d67', 'triceps', 'secondary', 1),
  -- Pike push-up
  ('2e14be52-1ca1-44c1-b0c1-b66d9f2f806c', 'ab526688-c7ce-56e4-bf4f-9c1ec619fd09', 'front_delts', 'primary', NULL),
  ('c0a35a93-aaae-4291-bfc8-7923db755328', 'ab526688-c7ce-56e4-bf4f-9c1ec619fd09', 'side_delts', 'secondary', 1),
  ('2b687b3f-061d-4ebe-8a04-ac33bd7b08b3', 'ab526688-c7ce-56e4-bf4f-9c1ec619fd09', 'triceps', 'secondary', 1),
  -- Handstand push-up
  ('f6a2eb1b-e8df-4955-8abd-5dc5b061bbad', '07e5ad22-c3fe-50be-9f60-262452f58acb', 'front_delts', 'primary', NULL),
  ('80dca4b6-771a-4f29-afb4-8843bcc898f1', '07e5ad22-c3fe-50be-9f60-262452f58acb', 'side_delts', 'secondary', 1),
  ('9c57409e-dfc6-403b-afdb-b85cd50afda3', '07e5ad22-c3fe-50be-9f60-262452f58acb', 'triceps', 'secondary', 1),
  -- Dumbbell front raise
  ('27cc1662-5e98-4b0d-be67-78eafc3fdc77', '420a5e17-c123-542b-9419-35d004d3ee69', 'front_delts', 'primary', NULL),
  ('e0179c65-0d7b-456a-8428-f3770d6c29f0', '420a5e17-c123-542b-9419-35d004d3ee69', 'side_delts', 'secondary', 2),
  -- Cable front raise
  ('9682d9ba-0db0-45c6-8c14-531fdb20e9af', '34a7c569-2e1a-535d-82f7-219b2dd77630', 'front_delts', 'primary', NULL),
  ('adf36316-7cd1-4847-afad-75cd4befabe1', '34a7c569-2e1a-535d-82f7-219b2dd77630', 'side_delts', 'secondary', 2),
  -- Behind-the-back cable lateral raise
  ('9ca227de-ed1c-44a8-8893-e67802ca984f', '5ebacc26-78a7-5472-b009-57d4f2a66b2d', 'side_delts', 'primary', NULL),
  -- Cable Y-raise
  ('478b1b1f-48db-4426-9852-0f72b78cd91d', 'a2f2d8d5-0a1e-5197-8a8f-7046dc266e29', 'side_delts', 'primary', NULL),
  ('fb4c71d4-745b-4508-8c5e-a35be996d217', 'a2f2d8d5-0a1e-5197-8a8f-7046dc266e29', 'traps', 'secondary', 2),
  -- Lean-away dumbbell lateral raise
  ('6964a8ba-59dc-4655-a187-2faa7f27c9df', '8a8e5b5f-3826-553a-a2fe-a9330ad61133', 'side_delts', 'primary', NULL),
  -- Seated dumbbell lateral raise
  ('ed171460-3cdb-4d3c-86c4-7d9f6776cc7e', '7fa710c4-8c14-563a-8c08-9f963062ebf6', 'side_delts', 'primary', NULL),
  -- Lying dumbbell lateral raise
  ('ec8dec12-0516-4684-a512-235a48292ca6', '8ab13e56-2b49-50ce-93b2-d57606233cac', 'side_delts', 'primary', NULL),
  -- Cable upright row
  ('63afe9ee-b602-4e0f-85cc-c6d565eab36c', 'a6101ff4-0f50-57cd-8fa0-d173c9d3454b', 'side_delts', 'primary', NULL),
  ('7fdcf4f2-6a1e-44d0-a472-78bcb9e9fd96', 'a6101ff4-0f50-57cd-8fa0-d173c9d3454b', 'traps', 'primary', NULL),
  -- Cable rear delt fly
  ('ab6802af-e4de-483a-a9a7-a86473ada7d9', '22236ce7-5737-533b-94a9-2eccaf6bfb24', 'rear_delts', 'primary', NULL),
  ('2a70c048-43e0-4f4c-9b83-31e470e9ef75', '22236ce7-5737-533b-94a9-2eccaf6bfb24', 'upper_back', 'secondary', 2),
  -- Rear delt row
  ('6057c8f7-a888-400e-8c0a-40f239d0f082', '62ddfdd7-06d7-56ed-988a-0194becbd4bd', 'rear_delts', 'primary', NULL),
  ('c874e997-ab1b-4fb9-ae95-c384810858d8', '62ddfdd7-06d7-56ed-988a-0194becbd4bd', 'upper_back', 'secondary', 1),
  ('277e0203-c9f9-4e9e-a195-f55e909f839a', '62ddfdd7-06d7-56ed-988a-0194becbd4bd', 'biceps', 'secondary', 2),
  -- Band pull-apart
  ('c7c17d6b-b529-4926-a866-e79eabdb545c', '461ba80b-8f32-59ae-9d78-24c84fa33458', 'rear_delts', 'primary', NULL),
  ('7e0969fa-da53-4818-ab3e-316ebea3702c', '461ba80b-8f32-59ae-9d78-24c84fa33458', 'upper_back', 'secondary', 1),
  -- Smith machine shrug
  ('0a00b53b-2238-461f-9863-d17c5f9bc851', '09b4bfcd-3836-51b9-8987-a465f4ff1fca', 'traps', 'primary', NULL),
  -- Cable shrug
  ('5d2fc36f-3488-4f53-b647-054944284b21', '83c15418-6165-53cf-9ac2-5090777d4ebd', 'traps', 'primary', NULL),
  -- Machine shrug
  ('e7b9ba44-405e-45a6-ad17-9c5ddb095ca4', '2f3a8f61-b95f-55e7-8b1f-7e45c2daad7c', 'traps', 'primary', NULL),
  -- Trap bar shrug
  ('958c8af2-fdec-420c-a133-455480329460', '5712590a-0824-5111-990a-866137a5b37d', 'traps', 'primary', NULL),
  -- Neutral-grip pull-up
  ('8a52aa3c-9546-4ffa-9d2b-a1e91f862aeb', '2e375ddb-f570-5115-b7c9-57ce3e8b14cb', 'lats', 'primary', NULL),
  ('463bcd9a-a3bc-4301-996a-5ee7c40968a0', '2e375ddb-f570-5115-b7c9-57ce3e8b14cb', 'biceps', 'secondary', 1),
  ('01801c9b-0fdf-4795-b4a4-3d3af4c0556e', '2e375ddb-f570-5115-b7c9-57ce3e8b14cb', 'upper_back', 'secondary', 1),
  -- Wide-grip pull-up
  ('7088877f-4552-4b0c-9a58-7582f0872b8b', '63de916b-4cc4-57b1-b59e-d1a41f2b3d75', 'lats', 'primary', NULL),
  ('cf76dccb-a677-4ef7-9a4e-7cf2377d4cdb', '63de916b-4cc4-57b1-b59e-d1a41f2b3d75', 'upper_back', 'secondary', 1),
  ('20357268-f800-4e8d-a9a8-f62cda658f85', '63de916b-4cc4-57b1-b59e-d1a41f2b3d75', 'biceps', 'secondary', 2),
  -- Underhand lat pulldown
  ('bccbac76-b445-4072-b6d4-56db4e488436', '95c467b4-2667-5f99-9d07-39ac195721ec', 'lats', 'primary', NULL),
  ('4e26625f-91c1-436b-a16a-f41c58c77d04', '95c467b4-2667-5f99-9d07-39ac195721ec', 'biceps', 'secondary', 1),
  ('bddd22d9-a756-495f-b24b-f05cb38caa57', '95c467b4-2667-5f99-9d07-39ac195721ec', 'upper_back', 'secondary', 1),
  -- Single-arm lat pulldown
  ('54629793-bdde-4a6a-8f27-f25ea723b4b7', '5245b1e1-c2cd-50c2-b576-bfe4eb37366a', 'lats', 'primary', NULL),
  ('834c13b5-5c24-4fd7-8051-4cfd30a57910', '5245b1e1-c2cd-50c2-b576-bfe4eb37366a', 'biceps', 'secondary', 1),
  ('cfc4b49f-bc0e-4a60-b725-8fc1aae9cdd5', '5245b1e1-c2cd-50c2-b576-bfe4eb37366a', 'upper_back', 'secondary', 2),
  -- Machine lat pulldown
  ('2e38d43e-f150-417f-9c4e-b26c35087b1a', 'ebf6cbd7-6bc9-5936-8e2b-b6eac1de6311', 'lats', 'primary', NULL),
  ('594a0362-351e-4578-b10d-17ab5fd6f4e0', 'ebf6cbd7-6bc9-5936-8e2b-b6eac1de6311', 'biceps', 'secondary', 1),
  ('8c8c7d6d-7853-428b-b9d0-d7929aa9f922', 'ebf6cbd7-6bc9-5936-8e2b-b6eac1de6311', 'upper_back', 'secondary', 1),
  -- Pullover machine
  ('9c29bb14-b318-42cf-9170-63ddc202b3b6', '3bceeb36-5510-5d19-8733-2a615e996ed5', 'lats', 'primary', NULL),
  -- Pendlay row
  ('96ee0801-2744-4145-ad81-b823f46e0001', 'ba899eb4-4c8a-5923-b0c7-238b926261bd', 'lats', 'primary', NULL),
  ('d17152e1-0ec2-4480-a482-d651dbe62473', 'ba899eb4-4c8a-5923-b0c7-238b926261bd', 'upper_back', 'primary', NULL),
  ('ce78ef2a-1e51-4c1b-a1cc-1a06f25291a8', 'ba899eb4-4c8a-5923-b0c7-238b926261bd', 'biceps', 'secondary', 1),
  ('025febdf-542b-481e-ba83-6137b180074e', 'ba899eb4-4c8a-5923-b0c7-238b926261bd', 'rear_delts', 'secondary', 2),
  ('d189c197-bf8c-4f2a-ba69-a3a7cd87bf22', 'ba899eb4-4c8a-5923-b0c7-238b926261bd', 'lower_back', 'secondary', 2),
  -- Yates row
  ('f76e83af-2235-4ae0-ad20-c00dcbf7284b', '0023f38d-d483-517b-9c8e-c0efd36f37b2', 'lats', 'primary', NULL),
  ('ecf8f328-1290-4e64-bdb0-acaf08bdd5f4', '0023f38d-d483-517b-9c8e-c0efd36f37b2', 'upper_back', 'primary', NULL),
  ('cb56f2c5-49ec-4d8f-a2e4-a73d723113ff', '0023f38d-d483-517b-9c8e-c0efd36f37b2', 'biceps', 'secondary', 1),
  ('84fe1586-f957-4553-bad3-4f6fc96c6c14', '0023f38d-d483-517b-9c8e-c0efd36f37b2', 'rear_delts', 'secondary', 2),
  ('24dbc49a-3506-4408-a88f-80fa1a25c67d', '0023f38d-d483-517b-9c8e-c0efd36f37b2', 'lower_back', 'secondary', 2),
  -- Meadows row
  ('03d52156-76fc-4e88-830b-421224f30168', 'fe2f6ba1-5ffc-51ba-a5a4-3d3656120d4d', 'lats', 'primary', NULL),
  ('741e45f7-750a-4b8a-974a-b815a4f3c296', 'fe2f6ba1-5ffc-51ba-a5a4-3d3656120d4d', 'upper_back', 'primary', NULL),
  ('ea7a58c7-70e4-4ba3-963c-300ca2efe0ee', 'fe2f6ba1-5ffc-51ba-a5a4-3d3656120d4d', 'biceps', 'secondary', 1),
  ('c36778c9-af6b-4cd9-80cd-07e2e3aab36d', 'fe2f6ba1-5ffc-51ba-a5a4-3d3656120d4d', 'rear_delts', 'secondary', 2),
  -- Barbell seal row
  ('37df7cb6-2238-41aa-ba33-5bb8d8e70c07', 'dcc4f4ed-f8d7-5a14-ae11-b3c0e4df1d48', 'lats', 'primary', NULL),
  ('c7a04a54-4a67-4c57-ab84-a49cc72eb0dd', 'dcc4f4ed-f8d7-5a14-ae11-b3c0e4df1d48', 'upper_back', 'primary', NULL),
  ('102d8fa9-c1cd-47a5-a27d-a678ff120a11', 'dcc4f4ed-f8d7-5a14-ae11-b3c0e4df1d48', 'biceps', 'secondary', 1),
  ('0050e7e4-d31d-46a4-852e-574e8ae7e74f', 'dcc4f4ed-f8d7-5a14-ae11-b3c0e4df1d48', 'rear_delts', 'secondary', 2),
  -- Smith machine row
  ('67beaeb5-ccce-4a00-a9a4-56ecbc8d1991', 'd1445417-d8f6-5cac-a282-2769c717af3e', 'lats', 'primary', NULL),
  ('37f75564-6f14-4a2a-8b66-9ad2e9eebd25', 'd1445417-d8f6-5cac-a282-2769c717af3e', 'upper_back', 'primary', NULL),
  ('6dc3a9be-97d7-484f-8a64-f4f4ad2b9bfc', 'd1445417-d8f6-5cac-a282-2769c717af3e', 'biceps', 'secondary', 1),
  ('b29062dc-e8d7-4b24-95e0-f844c062fdc7', 'd1445417-d8f6-5cac-a282-2769c717af3e', 'rear_delts', 'secondary', 2),
  ('16544db6-007d-42a5-8e90-907d08b89599', 'd1445417-d8f6-5cac-a282-2769c717af3e', 'lower_back', 'secondary', 2),
  -- Chest-supported T-bar row
  ('c3aa011b-35d4-4ca6-84cc-ba580d59bcd0', '3562c016-c690-5aaf-9a2c-450cea1341ff', 'upper_back', 'primary', NULL),
  ('a1b532ef-ffd2-4e0e-aae7-a2af05507522', '3562c016-c690-5aaf-9a2c-450cea1341ff', 'lats', 'primary', NULL),
  ('8b3e5602-1ad6-4531-8ebd-06664e01a338', '3562c016-c690-5aaf-9a2c-450cea1341ff', 'biceps', 'secondary', 1),
  ('cc82145d-edcf-431e-881a-9063b7e55b96', '3562c016-c690-5aaf-9a2c-450cea1341ff', 'rear_delts', 'secondary', 2),
  -- High row machine
  ('d5113b0e-c675-4ea4-953a-53cb199deb6d', 'dc90eebb-9d2c-587e-80ac-2547b01bc6d4', 'lats', 'primary', NULL),
  ('02a8f212-8e46-46c2-a3cd-f50b24d80133', 'dc90eebb-9d2c-587e-80ac-2547b01bc6d4', 'upper_back', 'primary', NULL),
  ('a7bd2bbc-85e0-4efb-8813-99218b00e71f', 'dc90eebb-9d2c-587e-80ac-2547b01bc6d4', 'biceps', 'secondary', 1),
  ('0b1bb194-57aa-44c9-a5c8-4ab764865143', 'dc90eebb-9d2c-587e-80ac-2547b01bc6d4', 'rear_delts', 'secondary', 2),
  -- Wide-grip seated cable row
  ('fb34cffe-441f-4144-8261-6008bf140d80', '0c5db396-e205-50c4-ad8a-f5bda56bf0fe', 'upper_back', 'primary', NULL),
  ('ebeed430-d2e4-47aa-a30b-c11ec8c02a4b', '0c5db396-e205-50c4-ad8a-f5bda56bf0fe', 'lats', 'secondary', 1),
  ('920588f0-20e8-44fe-a9ce-623b635286fd', '0c5db396-e205-50c4-ad8a-f5bda56bf0fe', 'rear_delts', 'secondary', 1),
  ('f48a4eb9-6af5-4f5d-9a82-46e72d76d966', '0c5db396-e205-50c4-ad8a-f5bda56bf0fe', 'biceps', 'secondary', 2),
  -- Single-arm cable row
  ('aa877e32-bb3a-4c97-9925-679706456495', 'a68b69d0-cabd-50ad-ba1b-d9e1577ca330', 'lats', 'primary', NULL),
  ('e0792135-d22e-461e-a066-46d18468d8d4', 'a68b69d0-cabd-50ad-ba1b-d9e1577ca330', 'upper_back', 'secondary', 1),
  ('b9872066-5946-4e5f-8cc8-f9660d5bd53c', 'a68b69d0-cabd-50ad-ba1b-d9e1577ca330', 'biceps', 'secondary', 1),
  ('5f9bc0bf-808f-4b78-b8ed-d5985db78908', 'a68b69d0-cabd-50ad-ba1b-d9e1577ca330', 'rear_delts', 'secondary', 2),
  -- Kelso shrug
  ('83fb3949-ff3e-46e0-a9f1-b0e2f1058d1a', 'd0160966-ca76-5219-987c-4fe20ac127dd', 'upper_back', 'primary', NULL),
  ('45d6a4d5-466f-45ba-880c-93003afd425e', 'd0160966-ca76-5219-987c-4fe20ac127dd', 'traps', 'primary', NULL),
  -- Muscle-up
  ('c491d51c-fc32-4560-9346-0b7952b74f79', 'd3dc20d2-16a0-548d-919f-ed2e1622251d', 'lats', 'primary', NULL),
  ('066cf8b7-2347-433c-af9d-d631e20a9a59', 'd3dc20d2-16a0-548d-919f-ed2e1622251d', 'upper_back', 'secondary', 1),
  ('fe7cb657-0e20-409a-81d2-f84fa06bb76c', 'd3dc20d2-16a0-548d-919f-ed2e1622251d', 'biceps', 'secondary', 1),
  ('9c56a7a9-c382-4cb8-9f08-0025e9b12db3', 'd3dc20d2-16a0-548d-919f-ed2e1622251d', 'triceps', 'secondary', 1),
  ('85cc5f6f-bf48-436c-bddd-d8261fb2055f', 'd3dc20d2-16a0-548d-919f-ed2e1622251d', 'chest', 'secondary', 2),
  -- Rack pull
  ('ef11cb26-fa32-4763-beeb-de9f664f69d7', '98ec61a9-6ac4-54f9-b381-b2c5bfb366e6', 'glutes', 'primary', NULL),
  ('8fa82428-026b-42e7-b6f5-cf5b2b738c23', '98ec61a9-6ac4-54f9-b381-b2c5bfb366e6', 'lower_back', 'primary', NULL),
  ('49e017d0-f015-425b-8433-8611f445d367', '98ec61a9-6ac4-54f9-b381-b2c5bfb366e6', 'hamstrings', 'secondary', 1),
  ('6998d079-1c48-40e8-826a-ee2f7b764a00', '98ec61a9-6ac4-54f9-b381-b2c5bfb366e6', 'traps', 'secondary', 1),
  -- Deficit deadlift
  ('8987e7a3-a998-44b9-bba2-0f3b36b43b08', '7e7f5658-adde-5c78-9675-e35cfc374a89', 'glutes', 'primary', NULL),
  ('a1b4b4c5-b731-4ec2-9414-1b2ce622ac8e', '7e7f5658-adde-5c78-9675-e35cfc374a89', 'lower_back', 'primary', NULL),
  ('ebb41da2-80ea-49cc-9d18-dbff8da7393a', '7e7f5658-adde-5c78-9675-e35cfc374a89', 'hamstrings', 'secondary', 1),
  ('97e125bd-57ce-477f-96f0-36860d712580', '7e7f5658-adde-5c78-9675-e35cfc374a89', 'quads', 'secondary', 1),
  ('0b173ad8-cd63-47d2-9b1d-28f5f4d2b2c7', '7e7f5658-adde-5c78-9675-e35cfc374a89', 'traps', 'secondary', 2),
  -- Paused deadlift
  ('3b6e96ca-75b7-4e7c-8508-fa0015cb055e', '0a2c9983-7874-5667-9a23-c67c2dee0133', 'glutes', 'primary', NULL),
  ('5369c8d0-1865-4ed1-a876-1c3af47c676f', '0a2c9983-7874-5667-9a23-c67c2dee0133', 'lower_back', 'primary', NULL),
  ('75ef2e1c-7b97-479a-94ff-40ae9cc04467', '0a2c9983-7874-5667-9a23-c67c2dee0133', 'hamstrings', 'secondary', 1),
  ('3fc1c5a8-f22b-4da9-8b47-bd3e514960f1', '0a2c9983-7874-5667-9a23-c67c2dee0133', 'quads', 'secondary', 1),
  ('7659ac70-e9c5-445c-a215-23cf41c0f1bd', '0a2c9983-7874-5667-9a23-c67c2dee0133', 'traps', 'secondary', 2),
  -- Stiff-leg deadlift
  ('2594f475-3736-47cd-94df-3f9b256899cc', '5f76bfd4-4e1d-579b-891f-633f08147cb0', 'hamstrings', 'primary', NULL),
  ('9164258b-8b0d-41e6-8471-c15ccc2231a0', '5f76bfd4-4e1d-579b-891f-633f08147cb0', 'glutes', 'primary', NULL),
  ('7a8fc033-0952-4ac6-8a05-fc6e2ae2a81d', '5f76bfd4-4e1d-579b-891f-633f08147cb0', 'lower_back', 'secondary', 1),
  -- Smith machine Romanian deadlift
  ('02ca533d-78a9-4b7b-803e-99c6d1975594', 'dced35a3-4891-5d47-8421-41627286ab46', 'hamstrings', 'primary', NULL),
  ('37a21d21-984c-4c7a-ba3f-02b4d77f281c', 'dced35a3-4891-5d47-8421-41627286ab46', 'glutes', 'primary', NULL),
  ('2e651644-b21c-47da-bd01-734c68b28b1a', 'dced35a3-4891-5d47-8421-41627286ab46', 'lower_back', 'secondary', 1),
  -- Single-leg Romanian deadlift
  ('4c687265-5154-42c5-b1eb-053ae31aa889', 'c7a0edfc-bb2e-5a3e-ade2-17243356defb', 'hamstrings', 'primary', NULL),
  ('434e1656-6ac0-4be4-9290-7387b5de117e', 'c7a0edfc-bb2e-5a3e-ade2-17243356defb', 'glutes', 'primary', NULL),
  -- Good morning
  ('65f7dd85-1f35-4c6d-8852-a2133c7b5924', 'f8450f04-425b-53de-9bd4-7527d032281d', 'hamstrings', 'primary', NULL),
  ('1a8267e9-c4c2-41eb-a165-08ddf278b9be', 'f8450f04-425b-53de-9bd4-7527d032281d', 'glutes', 'primary', NULL),
  ('f105d62a-0d7e-4ccb-8fa3-417fe1994985', 'f8450f04-425b-53de-9bd4-7527d032281d', 'lower_back', 'secondary', 1),
  -- Cable pull-through
  ('4da4a7c6-8571-494a-a7ca-a9121e4f8bc0', '762b21fd-a221-550d-b502-67fc0c360030', 'glutes', 'primary', NULL),
  ('af06323f-c52f-462d-ba88-b20b85f2e7b9', '762b21fd-a221-550d-b502-67fc0c360030', 'hamstrings', 'secondary', 1),
  -- Reverse hyperextension
  ('c71760ac-4ab3-4aa0-b464-05bc0e00ef26', '1ebb9bbf-c490-5321-a4ac-a5cca71c3a28', 'glutes', 'primary', NULL),
  ('e8aaae54-dfef-4e65-b858-1a0b658a9038', '1ebb9bbf-c490-5321-a4ac-a5cca71c3a28', 'hamstrings', 'secondary', 1),
  ('3ad49325-c839-4bb7-8332-3aadf28af294', '1ebb9bbf-c490-5321-a4ac-a5cca71c3a28', 'lower_back', 'secondary', 1),
  -- Glute-focused back extension
  ('0eeffb5b-4c46-448c-8ca0-6b2177e28e9f', '11526c5e-b568-5e2d-9f61-786a557b0c03', 'glutes', 'primary', NULL),
  ('9f63bd95-0fce-4094-bb67-720307fff1ca', '11526c5e-b568-5e2d-9f61-786a557b0c03', 'hamstrings', 'secondary', 1),
  -- Power clean
  ('1e09f1d8-8d62-4c33-acf5-4649a8478b00', '782076c2-3b0c-5dd1-9556-a5708866f717', 'glutes', 'primary', NULL),
  ('a388a4f7-a2c8-404a-880e-b9e23c53180e', '782076c2-3b0c-5dd1-9556-a5708866f717', 'quads', 'primary', NULL),
  ('73c09c10-7e02-4926-9863-55f26814ea9a', '782076c2-3b0c-5dd1-9556-a5708866f717', 'hamstrings', 'secondary', 1),
  ('4a7cc30f-120f-47f2-abea-80451354143d', '782076c2-3b0c-5dd1-9556-a5708866f717', 'traps', 'secondary', 1),
  -- Hang clean
  ('71fc90e6-07d8-40ea-9ef1-2c1819d33e98', '5f9ef57d-669e-54a1-ab92-a7cc38dab636', 'glutes', 'primary', NULL),
  ('ff4efc47-2196-43ec-ac56-09ab15fbf74a', '5f9ef57d-669e-54a1-ab92-a7cc38dab636', 'traps', 'primary', NULL),
  ('c01b5dc9-af95-4b99-afda-11812b5718e9', '5f9ef57d-669e-54a1-ab92-a7cc38dab636', 'hamstrings', 'secondary', 1),
  ('496e6b56-64f9-415a-808b-be44ea0ff2c7', '5f9ef57d-669e-54a1-ab92-a7cc38dab636', 'quads', 'secondary', 1),
  -- Clean and jerk
  ('7d88ce35-5bbc-4f01-9fb5-652e23d078d1', 'c626a763-2129-5113-98bf-20121dbf565a', 'quads', 'primary', NULL),
  ('21c3bae8-3612-4d1e-8291-3f25d8c183a8', 'c626a763-2129-5113-98bf-20121dbf565a', 'glutes', 'primary', NULL),
  ('7c9d7309-19ee-4901-90b3-2dc3db674d6b', 'c626a763-2129-5113-98bf-20121dbf565a', 'hamstrings', 'secondary', 1),
  ('81f782e7-8563-4a5d-a306-bb56ace95844', 'c626a763-2129-5113-98bf-20121dbf565a', 'traps', 'secondary', 1),
  ('3ef7fa48-48d4-4a4c-81df-104722d80757', 'c626a763-2129-5113-98bf-20121dbf565a', 'front_delts', 'secondary', 1),
  ('c9e423d9-87f6-4d44-a905-9a0d94a9c487', 'c626a763-2129-5113-98bf-20121dbf565a', 'triceps', 'secondary', 2),
  -- Snatch
  ('02d72664-bf39-490f-8ace-76b78c927621', '6f06a1af-79be-57df-a40a-fffd2a9e3a3c', 'glutes', 'primary', NULL),
  ('b0e93353-08cd-40a5-8846-7c140cebf8da', '6f06a1af-79be-57df-a40a-fffd2a9e3a3c', 'quads', 'primary', NULL),
  ('0114f6d1-2ad6-42a3-8803-1851774e9547', '6f06a1af-79be-57df-a40a-fffd2a9e3a3c', 'hamstrings', 'secondary', 1),
  ('d1cce929-aef4-428f-a15d-6067930fb6e1', '6f06a1af-79be-57df-a40a-fffd2a9e3a3c', 'traps', 'secondary', 1),
  ('3c651ec9-c47d-452e-b747-61ca8dbd2b9d', '6f06a1af-79be-57df-a40a-fffd2a9e3a3c', 'side_delts', 'secondary', 2),
  -- Low-bar back squat
  ('192a9c81-0605-4362-956c-ffc08f25f42a', '36e34ab4-d9b0-5f07-add4-435c3f6db019', 'quads', 'primary', NULL),
  ('bc1fdc30-e595-442e-b22c-a7f6a8dee0f2', '36e34ab4-d9b0-5f07-add4-435c3f6db019', 'glutes', 'primary', NULL),
  ('bc06c97f-dd3d-40ac-91ba-308d9c3f48ea', '36e34ab4-d9b0-5f07-add4-435c3f6db019', 'adductors', 'secondary', 1),
  ('04f99aa3-19de-4f29-8f6d-93d6e9ff1e70', '36e34ab4-d9b0-5f07-add4-435c3f6db019', 'lower_back', 'secondary', 2),
  -- Paused squat
  ('12442fec-4ab4-406c-a90e-1c50ffbdd5ee', 'e7852816-4d4a-5dc2-925e-34221afd6514', 'quads', 'primary', NULL),
  ('4e7745f5-de4b-4224-a015-87a7307a5f49', 'e7852816-4d4a-5dc2-925e-34221afd6514', 'glutes', 'primary', NULL),
  ('dc111b19-f4d3-4a5c-b814-a81e64912dbe', 'e7852816-4d4a-5dc2-925e-34221afd6514', 'adductors', 'secondary', 1),
  ('bed26bdf-d4ea-4a1b-97ac-ef7bb2aa6c34', 'e7852816-4d4a-5dc2-925e-34221afd6514', 'lower_back', 'secondary', 2),
  -- Box squat
  ('5958da96-74c8-495a-ab24-dfa00b05432e', '26eb655c-ffd1-56df-a66f-6882df12a897', 'quads', 'primary', NULL),
  ('3771de76-42e1-419e-b296-042b3633e8de', '26eb655c-ffd1-56df-a66f-6882df12a897', 'glutes', 'primary', NULL),
  ('eb010e70-9739-4f0c-bda0-e52ffbd7d80f', '26eb655c-ffd1-56df-a66f-6882df12a897', 'adductors', 'secondary', 1),
  ('7af574f4-5d28-465d-8668-cfa867042ecd', '26eb655c-ffd1-56df-a66f-6882df12a897', 'lower_back', 'secondary', 2),
  -- Safety bar squat
  ('3f277ffd-8196-4ed0-9cd7-0091bc8d8c08', '2ac50445-b742-5adb-83fc-81c8b85695db', 'quads', 'primary', NULL),
  ('ac75f674-f5f2-48f6-a432-eb506946167e', '2ac50445-b742-5adb-83fc-81c8b85695db', 'glutes', 'primary', NULL),
  ('6909fc24-c890-41c4-ae9d-e3acf095990d', '2ac50445-b742-5adb-83fc-81c8b85695db', 'adductors', 'secondary', 1),
  ('ef1cca6f-508c-40e1-ba5c-7b0b32d4c724', '2ac50445-b742-5adb-83fc-81c8b85695db', 'lower_back', 'secondary', 2),
  -- Zercher squat
  ('0681dc9c-c3a7-4e45-8399-4e8705b6fb14', 'e83ca181-e794-5dc9-be57-d9053852c959', 'quads', 'primary', NULL),
  ('2288532c-0528-4880-83f3-0aa0d799250a', 'e83ca181-e794-5dc9-be57-d9053852c959', 'glutes', 'primary', NULL),
  ('e03a8d73-2821-455f-a80f-967870d48eeb', 'e83ca181-e794-5dc9-be57-d9053852c959', 'adductors', 'secondary', 1),
  ('b512e63a-557c-4366-8a58-59e624075d22', 'e83ca181-e794-5dc9-be57-d9053852c959', 'upper_back', 'secondary', 2),
  -- Pendulum squat
  ('f24c972b-e1a9-47a7-a587-b03be410f58a', 'f176f262-5764-51ca-9494-2b208aaddd86', 'quads', 'primary', NULL),
  ('f9c3b063-ecfa-4891-821c-bc417eea91b3', 'f176f262-5764-51ca-9494-2b208aaddd86', 'glutes', 'secondary', 1),
  ('842d2969-930a-427d-ae42-9a63277d39d5', 'f176f262-5764-51ca-9494-2b208aaddd86', 'adductors', 'secondary', 2),
  -- Belt squat
  ('84a75cbd-042e-4179-8eb6-cf7526ab6b93', '1dfbe34a-c5d5-56d8-b8c7-ad82b9011364', 'quads', 'primary', NULL),
  ('a74ccc45-aa1e-462f-8098-a79477e94232', '1dfbe34a-c5d5-56d8-b8c7-ad82b9011364', 'glutes', 'primary', NULL),
  ('a0cf42b8-e956-4f3d-9048-38c44671f659', '1dfbe34a-c5d5-56d8-b8c7-ad82b9011364', 'adductors', 'secondary', 1),
  -- V-squat
  ('bdaccf09-539a-4d5e-b37c-583284ccb89e', '237469d2-4721-5f79-a9b3-915bbff9d9d8', 'quads', 'primary', NULL),
  ('251ed475-36d5-4cfb-b403-69e049439cee', '237469d2-4721-5f79-a9b3-915bbff9d9d8', 'glutes', 'secondary', 1),
  ('dfacb925-6dd8-4f32-b30f-4ed39642b7c4', '237469d2-4721-5f79-a9b3-915bbff9d9d8', 'adductors', 'secondary', 2),
  -- Single-leg press
  ('2fe7d249-b0db-403f-b9ee-43f683af4b83', '175997ef-dbea-5cbe-9b54-b5539e5f194e', 'quads', 'primary', NULL),
  ('118ae909-ca57-4523-af76-b0644b69ad6c', '175997ef-dbea-5cbe-9b54-b5539e5f194e', 'glutes', 'secondary', 1),
  ('635ba684-3c38-4db7-8265-911b66af7f42', '175997ef-dbea-5cbe-9b54-b5539e5f194e', 'adductors', 'secondary', 2),
  -- Horizontal leg press
  ('aae0c503-0d50-44d2-86e6-3341b67cdd4c', '6a4b302b-d0b9-5325-88c8-3375e988db3f', 'quads', 'primary', NULL),
  ('6bb01dfa-13e0-4461-848d-db095d8d5f38', '6a4b302b-d0b9-5325-88c8-3375e988db3f', 'glutes', 'secondary', 1),
  ('96a4510d-42c5-4487-9687-513be305db1a', '6a4b302b-d0b9-5325-88c8-3375e988db3f', 'adductors', 'secondary', 2),
  -- Bodyweight squat
  ('a068a08b-07e8-435d-912b-44ef187bd4ce', '7fc31519-c3ab-57cf-ba9b-ce1d3f9c80d6', 'quads', 'primary', NULL),
  ('27fcbd33-7cce-427a-a221-837a50a4dc6f', '7fc31519-c3ab-57cf-ba9b-ce1d3f9c80d6', 'glutes', 'secondary', 1),
  ('73710455-5f6f-4631-85f7-943edf40cb83', '7fc31519-c3ab-57cf-ba9b-ce1d3f9c80d6', 'adductors', 'secondary', 2),
  -- Sissy squat
  ('54bfe6c7-9aa9-4324-aad0-acfb0ec42962', '515f4084-778c-59e3-bbaf-cebbc3e3c813', 'quads', 'primary', NULL),
  -- Reverse Nordic curl
  ('3fdd50d8-1820-4ceb-b8a4-f69bd6429313', 'fecadd55-370f-5986-9377-ca69eea252b6', 'quads', 'primary', NULL),
  -- Pistol squat
  ('05ae14a2-4621-4bf9-a6b9-cc0f4caf9a73', 'feb25476-f4e5-5900-8560-ea654abd1180', 'quads', 'primary', NULL),
  ('62e41696-9315-49bd-8882-17404134b11e', 'feb25476-f4e5-5900-8560-ea654abd1180', 'glutes', 'primary', NULL),
  ('0c07e33b-5416-4573-8ec7-d2ff7371d0f4', 'feb25476-f4e5-5900-8560-ea654abd1180', 'adductors', 'secondary', 2),
  -- Single-leg extension
  ('2c0002d6-9429-4755-8be9-6ab2f4da7f9e', '294e90ab-70e6-5135-90eb-bbb09fe96301', 'quads', 'primary', NULL),
  -- Smith machine Bulgarian split squat
  ('fdc91802-4b33-496f-a6fb-2318dba19e7d', 'b9f905f7-0faa-513d-991e-7f10d5b06eb4', 'quads', 'primary', NULL),
  ('6843a637-1dfd-4cdc-9af7-b1e2c151b054', 'b9f905f7-0faa-513d-991e-7f10d5b06eb4', 'glutes', 'primary', NULL),
  ('ca86a0dd-6cb1-414b-a3fe-9525034e227b', 'b9f905f7-0faa-513d-991e-7f10d5b06eb4', 'adductors', 'secondary', 2),
  -- Barbell Bulgarian split squat
  ('8b98c793-5dd1-47ef-bdc6-62651a874110', '3613b5a4-0e1e-5442-a62b-a34c1bb429c6', 'quads', 'primary', NULL),
  ('08f3736f-4b8b-4ba9-a898-38c5402b8db8', '3613b5a4-0e1e-5442-a62b-a34c1bb429c6', 'glutes', 'primary', NULL),
  ('8ef7a2ae-cd21-4d33-9e60-7e24afd44021', '3613b5a4-0e1e-5442-a62b-a34c1bb429c6', 'adductors', 'secondary', 2),
  -- Split squat
  ('db4f5d5e-287e-4b31-b750-e3d269cccca6', 'ba31425f-d0ec-5555-932a-dd39bcdeee78', 'quads', 'primary', NULL),
  ('7de0d561-277b-4845-8cb5-96c9221999c2', 'ba31425f-d0ec-5555-932a-dd39bcdeee78', 'glutes', 'primary', NULL),
  ('9feb106b-d014-41f7-8ba7-825be34adab3', 'ba31425f-d0ec-5555-932a-dd39bcdeee78', 'adductors', 'secondary', 2),
  -- Dumbbell reverse lunge
  ('baeb7630-66c0-40cf-a601-68ca743f9b04', 'ab11edd4-2267-50f3-869e-4388b3004416', 'quads', 'primary', NULL),
  ('008d5169-b36e-4177-9882-a7eef3fc2520', 'ab11edd4-2267-50f3-869e-4388b3004416', 'glutes', 'primary', NULL),
  ('1470f037-5da3-4205-9cfd-c154a97531a1', 'ab11edd4-2267-50f3-869e-4388b3004416', 'adductors', 'secondary', 2),
  -- Barbell lunge
  ('c7c9df2a-0afa-4376-8793-9c008f775d53', '9d99968e-02f3-5ecf-b1ee-883b6c5e92d2', 'quads', 'primary', NULL),
  ('f11e62ce-5497-4add-8417-a35b3f5c457d', '9d99968e-02f3-5ecf-b1ee-883b6c5e92d2', 'glutes', 'primary', NULL),
  ('f06b6d08-72d6-4509-a9ed-910b91bb742e', '9d99968e-02f3-5ecf-b1ee-883b6c5e92d2', 'adductors', 'secondary', 2),
  -- Smith machine lunge
  ('f1d49d33-b619-42b9-a398-43375e57c755', '3686d80a-74d7-51d5-8f18-a5ab6d85da83', 'quads', 'primary', NULL),
  ('02fb2107-fa7c-4b4b-8dc8-00f9aaabf31a', '3686d80a-74d7-51d5-8f18-a5ab6d85da83', 'glutes', 'primary', NULL),
  ('02562c41-0f86-48d1-a691-b414fb95af56', '3686d80a-74d7-51d5-8f18-a5ab6d85da83', 'adductors', 'secondary', 2),
  -- Dumbbell step-up
  ('8262fd1b-b1f6-4293-bbc1-f9ec749c3d84', 'f9a5aaab-6846-5923-b357-6965ccc2ddf8', 'quads', 'primary', NULL),
  ('b29e9851-b836-4bcc-936f-2c750fc223bc', 'f9a5aaab-6846-5923-b357-6965ccc2ddf8', 'glutes', 'primary', NULL),
  ('a5d903e9-9431-4f92-bc48-65f78d3c3ed2', 'f9a5aaab-6846-5923-b357-6965ccc2ddf8', 'adductors', 'secondary', 2),
  -- Curtsy lunge
  ('242fa420-4b82-42b4-ab36-c9e36b6e1d08', 'd8dce433-5a77-569e-962d-10ca38e236de', 'quads', 'primary', NULL),
  ('29ba1358-6df4-49d7-8e6f-d057d1814050', 'd8dce433-5a77-569e-962d-10ca38e236de', 'glutes', 'primary', NULL),
  ('e7553d85-ae8d-4001-a4c7-ee18dcdbced2', 'd8dce433-5a77-569e-962d-10ca38e236de', 'adductors', 'secondary', 2),
  -- Machine hip thrust
  ('a9862ac2-f126-4a68-8c3a-0eb46247185a', '405155e5-7a12-50f7-9bc4-2e26e16ed00b', 'glutes', 'primary', NULL),
  ('b7fecd98-7ad3-4d4f-b63e-a840af8c17cd', '405155e5-7a12-50f7-9bc4-2e26e16ed00b', 'hamstrings', 'secondary', 2),
  -- Smith machine hip thrust
  ('fc8acf22-1fe9-4500-961e-1a2a88fe4328', 'baa70c15-4be7-5133-b073-2691bcfd29b0', 'glutes', 'primary', NULL),
  ('cdde08bb-b11c-444b-9967-25e937d72e29', 'baa70c15-4be7-5133-b073-2691bcfd29b0', 'hamstrings', 'secondary', 2),
  -- Single-leg hip thrust
  ('948535f4-efef-457f-a4fc-99692b0dad1f', '8332e2a4-6952-5a72-9c9b-90aeeeb7e7ae', 'glutes', 'primary', NULL),
  ('9615ce40-1838-4216-9a79-bf5743fb9a67', '8332e2a4-6952-5a72-9c9b-90aeeeb7e7ae', 'hamstrings', 'secondary', 2),
  -- Barbell glute bridge
  ('e33b338e-f16c-458c-b4e5-8525cd3c9009', '5358c881-2db7-527c-b0b8-a8a9d62c2755', 'glutes', 'primary', NULL),
  ('b409fb58-2d57-4ac8-b093-71f20a954219', '5358c881-2db7-527c-b0b8-a8a9d62c2755', 'hamstrings', 'secondary', 2),
  -- Machine glute kickback
  ('0d2714f1-a898-4976-b59c-b9205a248c0c', '7b4db387-4964-59f4-b1b9-f966f68697ea', 'glutes', 'primary', NULL),
  -- Cable hip abduction
  ('eb341546-1339-48c2-a1e2-722d92d586c6', 'c05d0c89-c9b0-5d87-8e97-9fd81805ba2f', 'glutes', 'primary', NULL),
  -- Copenhagen adduction
  ('60e8fe81-4dde-4da1-bebc-aef3f36d7856', '83892939-4949-56fc-b6b6-809cf2279c85', 'adductors', 'primary', NULL),
  ('8bed4826-6b88-4b35-8c5c-6003a2dc63da', '83892939-4949-56fc-b6b6-809cf2279c85', 'obliques', 'secondary', 2),
  -- Standing leg curl
  ('7795df58-4c5c-472e-8391-c70020138db4', '1f77ddf9-ab0f-503b-9e22-ea2f77cf8f72', 'hamstrings', 'primary', NULL),
  -- Nordic hamstring curl
  ('be037250-0c56-41c1-b11c-5637ea546149', '33c50880-0b18-5a27-a8c2-2047757d8296', 'hamstrings', 'primary', NULL),
  -- Glute-ham raise
  ('02bb6915-dd26-4d1d-8ef8-68bd28e50a07', '0a4da077-d17c-5ae8-b681-3baa98a92ead', 'hamstrings', 'primary', NULL),
  ('f1f08b58-7103-4c78-8664-57b1f2b8b553', '0a4da077-d17c-5ae8-b681-3baa98a92ead', 'glutes', 'secondary', 1),
  -- Stability ball leg curl
  ('81835a48-eda2-4c7a-b2e4-296cb16aea9c', '08a4f081-e6ef-5932-8f02-54c2c53703a8', 'hamstrings', 'primary', NULL),
  ('f0e62fb0-a292-4177-b4c8-44284fdf528f', '08a4f081-e6ef-5932-8f02-54c2c53703a8', 'glutes', 'secondary', 2),
  -- Smith machine calf raise
  ('296a70ce-2101-4e89-817a-53ebf53efa68', 'c522c07c-19b7-59b4-b79e-cb63e0848035', 'calves', 'primary', NULL),
  -- Single-leg calf raise
  ('76cc5a4c-53c7-4ec4-80e1-c46c27d9485a', '3278c8c4-85dc-5f74-93e4-2815ca184ef6', 'calves', 'primary', NULL),
  -- Donkey calf raise
  ('2cee33b9-a388-47d5-91ea-d75edf8f8a65', 'e4735ccb-ad47-50bb-a27d-5bca125a2c68', 'calves', 'primary', NULL),
  -- Bodyweight calf raise
  ('b7af36fe-e144-478c-96f8-4ebdb83d063d', '54998ec7-99ff-51af-8142-e425c33ef1c2', 'calves', 'primary', NULL),
  -- Bayesian cable curl
  ('0c46560b-4864-44b2-bd78-9104215e66cb', '9be5ba49-f3e5-5e10-94d5-cdd5a1fe47c4', 'biceps', 'primary', NULL),
  ('10ab7b12-1186-41cc-8caf-ad7aa4abeba1', '9be5ba49-f3e5-5e10-94d5-cdd5a1fe47c4', 'forearms', 'secondary', 2),
  -- Lying cable curl
  ('b3247deb-b62c-4520-954b-8c904764688f', '11fa4b06-a242-57c4-8267-b587f3518468', 'biceps', 'primary', NULL),
  ('2147e2b9-b661-411b-bf61-2708c2d51654', '11fa4b06-a242-57c4-8267-b587f3518468', 'forearms', 'secondary', 2),
  -- Lying dumbbell curl
  ('4cd847c4-2f6c-4f86-b7e3-46d5e0f10079', '47888ef2-4270-59f0-9700-258b2fe2bd9c', 'biceps', 'primary', NULL),
  ('fd21331b-6182-4e8f-a571-01b413625928', '47888ef2-4270-59f0-9700-258b2fe2bd9c', 'forearms', 'secondary', 2),
  -- Dumbbell preacher curl
  ('2d6c498d-4565-4811-bd42-a4c8ca37dad8', 'cc58678e-1d19-5983-88be-c95b7ff91a47', 'biceps', 'primary', NULL),
  ('3d08900a-6718-4dec-b05b-7042a2c71006', 'cc58678e-1d19-5983-88be-c95b7ff91a47', 'forearms', 'secondary', 2),
  -- Machine preacher curl
  ('f5b4d466-b022-4aa8-ad0e-0b8c95eca76b', 'cd496fb2-bb7f-535c-83ae-0e8f82f7b4df', 'biceps', 'primary', NULL),
  ('f1ad71bb-4e37-46d9-b410-29c9eaa25efa', 'cd496fb2-bb7f-535c-83ae-0e8f82f7b4df', 'forearms', 'secondary', 2),
  -- Cable preacher curl
  ('018153f5-cbea-43c1-b292-8df8fb26aa2d', '8346215a-1375-5861-ac83-e1f272885dd1', 'biceps', 'primary', NULL),
  ('41aa1af2-0eac-4b6c-a4e9-88b543da15a1', '8346215a-1375-5861-ac83-e1f272885dd1', 'forearms', 'secondary', 2),
  -- Machine biceps curl
  ('7999e5b9-ffc8-42f9-ac5f-e2c3e2fe056d', 'ef5f4a73-a6f2-5821-8cb4-be22e58d53a5', 'biceps', 'primary', NULL),
  ('c18b50b6-d929-4623-80ba-b7a8fff7fea1', 'ef5f4a73-a6f2-5821-8cb4-be22e58d53a5', 'forearms', 'secondary', 2),
  -- Spider curl
  ('87d67dd8-06f7-42a7-b330-5733c50d8d2d', '5b89ab23-ec46-593d-90b0-37241db030b9', 'biceps', 'primary', NULL),
  ('8a3e4c8f-64ab-4e5a-b648-967470ccdb6e', '5b89ab23-ec46-593d-90b0-37241db030b9', 'forearms', 'secondary', 2),
  -- Concentration curl
  ('b96bd289-b1a6-44a1-832d-9e1d4a162fda', '80e1b15c-b933-5d2d-aab6-4a151968314e', 'biceps', 'primary', NULL),
  ('ec80802f-2666-4f97-a464-9291643ab1ae', '80e1b15c-b933-5d2d-aab6-4a151968314e', 'forearms', 'secondary', 2),
  -- Drag curl
  ('601906a8-7214-4093-a0ab-0072b22287be', '55f34685-563c-5fe9-b48a-d0648be2ef13', 'biceps', 'primary', NULL),
  ('20ff53c8-9931-4926-a204-a4a57a75eeee', '55f34685-563c-5fe9-b48a-d0648be2ef13', 'forearms', 'secondary', 2),
  -- High cable curl
  ('0054f25e-74fd-4387-92b8-76977c52e63b', '7091fd87-10c0-518c-8618-5f4665cc57b7', 'biceps', 'primary', NULL),
  ('9621ec35-eb48-4b77-bfd4-5a0389b20273', '7091fd87-10c0-518c-8618-5f4665cc57b7', 'forearms', 'secondary', 2),
  -- Seated dumbbell curl
  ('8f0f42d5-b976-4332-a58b-ade3687f7b46', '882d90a0-b784-5820-8c93-3957d0e39c23', 'biceps', 'primary', NULL),
  ('dc2c9ad6-d461-4f59-bac7-2df1f0a95c21', '882d90a0-b784-5820-8c93-3957d0e39c23', 'forearms', 'secondary', 2),
  -- Zottman curl
  ('ec8fd8b5-d66b-478e-b4ed-5a80a7bdbfe4', 'b1f98582-c4a5-5996-81e1-043a8ad22937', 'biceps', 'primary', NULL),
  ('6c983c79-691d-435b-a044-6c2ce5af9fee', 'b1f98582-c4a5-5996-81e1-043a8ad22937', 'forearms', 'primary', NULL),
  -- Rope hammer curl
  ('e89c11f5-cac7-40d1-98b3-643c16d4c2b8', '9e3db074-9869-562a-9768-43323a0c5b99', 'biceps', 'primary', NULL),
  ('c35413f4-9432-44a6-adfb-b98f7740e952', '9e3db074-9869-562a-9768-43323a0c5b99', 'forearms', 'secondary', 1),
  -- Cross-body hammer curl
  ('e953bfe6-806e-4b64-b0f4-447a8efd1ee8', '06d911c5-9bbd-5073-b190-3f08130cd580', 'biceps', 'primary', NULL),
  ('efb944ce-4c4c-4959-9f9a-0346ab66fa40', '06d911c5-9bbd-5073-b190-3f08130cd580', 'forearms', 'secondary', 1),
  -- Preacher hammer curl
  ('668e1a1a-6948-4325-af9c-1d896c97811f', '9a5f2bb7-bf84-5bd8-b114-3892fcb74ce3', 'biceps', 'primary', NULL),
  ('14890b60-11a6-425c-8b21-a92a9078635e', '9a5f2bb7-bf84-5bd8-b114-3892fcb74ce3', 'forearms', 'secondary', 1),
  -- Incline hammer curl
  ('8875e394-a9be-43a6-88ea-d09a011e89cb', 'cd130301-6505-54c6-ba4f-f9b38c0d13ac', 'biceps', 'primary', NULL),
  ('bcc9b16d-fcee-4534-8aa6-3c719c8fbbb0', 'cd130301-6505-54c6-ba4f-f9b38c0d13ac', 'forearms', 'secondary', 1),
  -- Cable reverse curl
  ('f636d936-c0dc-4176-80ed-09df4fe16941', 'bee3e5d0-2be5-564a-82af-e7eda1b65915', 'forearms', 'primary', NULL),
  ('51f07477-85d5-46a2-9260-016f89066b2e', 'bee3e5d0-2be5-564a-82af-e7eda1b65915', 'biceps', 'secondary', 1),
  -- Dumbbell wrist curl
  ('a898770e-2598-4eab-9370-0947208c0b96', '35cc92d1-8aa6-5e11-a735-0e912cc24f5a', 'forearms', 'primary', NULL),
  -- Cable wrist curl
  ('e9fbbd97-6462-4ae4-878f-f9effa113bff', 'f5608e48-e9dd-527f-9d42-ee1851bcbbf4', 'forearms', 'primary', NULL),
  -- Behind-the-back wrist curl
  ('782acbac-7249-4004-a166-a943fce240b2', '9f579fde-24f5-5d95-aff0-09944febd3cd', 'forearms', 'primary', NULL),
  -- Wrist roller
  ('aa8f5e81-a34a-4877-9f6a-6960d26f99f5', 'da852157-b150-5e28-8093-9d334dfb02a6', 'forearms', 'primary', NULL),
  -- Recline curl
  ('b22399e9-d43e-4782-9121-5cfe4abccc7c', '81c1aa4e-f24d-4f61-93af-2a133dd2b18d', 'biceps', 'primary', NULL),
  ('ec9750de-fd13-44cb-8b86-e36089bbdc07', '81c1aa4e-f24d-4f61-93af-2a133dd2b18d', 'forearms', 'secondary', 2),
  -- Straight-bar triceps pushdown
  ('f44e09fa-b04f-4f0f-8ef8-1265b3357f99', 'f49971fd-35cd-52e6-bee1-dc46a0dd4798', 'triceps', 'primary', NULL),
  -- Single-arm triceps pushdown
  ('eab29daf-6cca-4872-ac73-531e7147b548', 'c35c46c2-5484-5420-a40e-7abf36d4321a', 'triceps', 'primary', NULL),
  -- Reverse-grip triceps pushdown
  ('e3d1ecce-5033-4130-acc9-5feb0d1693c1', '4ba7ebba-75ce-5da1-8ea6-73426fd0ce64', 'triceps', 'primary', NULL),
  -- Single-arm overhead cable extension
  ('55c89fbc-5af3-414f-86b1-b4932a60b681', '3cf727be-dc64-5bf0-8735-4d61019d3072', 'triceps', 'primary', NULL),
  -- Katana triceps extension
  ('f2558d89-bb3a-4edc-983b-abe24c18e7ef', 'd16432a2-6708-57a3-a390-3d0d49e3745b', 'triceps', 'primary', NULL),
  -- Cross-body cable triceps extension
  ('2a81e332-07e3-44c6-be72-9c221d475bb5', 'e6764976-4056-5bc0-ab4b-8c6f9f8ce08a', 'triceps', 'primary', NULL),
  -- Cable triceps kickback
  ('e22621a8-c147-406e-ab3f-7b73a9db1aaf', '5fef4d94-dcea-5c44-ac41-426a6c348e6f', 'triceps', 'primary', NULL),
  -- Dumbbell triceps kickback
  ('51d9f72a-00de-4635-baa0-9af7b57cadde', '426f5feb-4c9e-5f0a-a5a9-8b18aa31346f', 'triceps', 'primary', NULL),
  -- Dumbbell skull crusher
  ('ea409ddd-cfa7-4a3f-90e9-f353204368fa', 'a8c10826-6458-5ea9-9fc2-d11246a7d17a', 'triceps', 'primary', NULL),
  -- EZ-bar overhead triceps extension
  ('2d719e6d-5429-49d5-b207-4dda4fa239f8', '23888521-0fde-58fe-ab92-270e10bac1aa', 'triceps', 'primary', NULL),
  -- Machine triceps extension
  ('c93aef5d-ba62-4fb9-a5c4-10bab04fe80c', 'a6df59de-f3a4-52eb-ac92-3c96f68eace8', 'triceps', 'primary', NULL),
  -- JM press
  ('862485d2-8bf4-4963-93d2-920197d60c73', 'dfb5280a-a013-5336-8ed9-ce7b87a4d8cb', 'triceps', 'primary', NULL),
  ('4928da14-4913-4d17-afcb-1edbced0d522', 'dfb5280a-a013-5336-8ed9-ce7b87a4d8cb', 'chest', 'secondary', 2),
  -- Smith machine JM press
  ('c708a7fd-91e1-4721-b0ac-58c24b1915a9', '2695d79c-81e6-5256-998c-0effceae961f', 'triceps', 'primary', NULL),
  ('f69ed2b6-5c60-43d7-ae79-607fd4f55804', '2695d79c-81e6-5256-998c-0effceae961f', 'chest', 'secondary', 2),
  -- Smith machine close-grip bench press
  ('d6dfaab4-e97c-4118-a14b-ae59d4d51241', 'e74a0522-0557-502d-8dfc-fbc05070c83a', 'triceps', 'primary', NULL),
  ('2b75cd65-19d0-4c4f-8115-3f78ccf5e43e', 'e74a0522-0557-502d-8dfc-fbc05070c83a', 'chest', 'secondary', 1),
  ('b36a55f6-666f-4a37-b366-e2cd1b665be1', 'e74a0522-0557-502d-8dfc-fbc05070c83a', 'front_delts', 'secondary', 2),
  -- Bench dip
  ('c7d892f4-7e65-454b-a0e2-70777d4c2001', '26e2ee2b-1879-59c4-8870-1446655188d5', 'triceps', 'primary', NULL),
  ('23a67b63-bc03-443d-b7e0-f0453a0861cd', '26e2ee2b-1879-59c4-8870-1446655188d5', 'chest', 'secondary', 1),
  ('8d1f78a8-7107-4fb1-af51-c45e18718095', '26e2ee2b-1879-59c4-8870-1446655188d5', 'front_delts', 'secondary', 2),
  -- Sit-up
  ('d5e623d5-beda-4c06-9ac5-b47b3c3f44b7', '7340d5fa-802f-5d91-82eb-d4e4a939f7fb', 'abs', 'primary', NULL),
  ('29f76221-5670-4c06-9d6e-22beaef10ccc', '7340d5fa-802f-5d91-82eb-d4e4a939f7fb', 'obliques', 'secondary', 2),
  -- Decline crunch
  ('6a4ccd52-f844-4d41-a2b2-fe3afe5b187f', '5e3a48d9-5ce3-50a0-8c1d-aeaf12a8f3d4', 'abs', 'primary', NULL),
  -- Reverse crunch
  ('6b028713-a210-43e7-aef4-5bdc78d186e7', 'edb83d7b-4447-5c18-baa0-62e51b76fc45', 'abs', 'primary', NULL),
  ('36f6b180-4a77-4766-9920-07eb16b8ac9e', 'edb83d7b-4447-5c18-baa0-62e51b76fc45', 'obliques', 'secondary', 2),
  -- Captain's chair leg raise
  ('1dd1d983-51c5-4f43-b5c5-645d709f0602', 'c7cabf60-cfb8-52be-81ed-599173ab44af', 'abs', 'primary', NULL),
  ('2966f428-1afc-4d4e-b628-a3546f5a9534', 'c7cabf60-cfb8-52be-81ed-599173ab44af', 'obliques', 'secondary', 2),
  -- Lying leg raise
  ('8f002d01-0c0a-49c7-88f3-205caccb2f70', 'c37ea790-2601-5e24-a137-02a9fb73ebb8', 'abs', 'primary', NULL),
  ('2cc58b6a-8f6e-425a-8ffa-c0072796afe1', 'c37ea790-2601-5e24-a137-02a9fb73ebb8', 'obliques', 'secondary', 2),
  -- Bicycle crunch
  ('4a0e6266-2a87-4553-8464-12e740d9eb88', '29a10ffe-cb14-50aa-873a-0d2abf0ea403', 'abs', 'primary', NULL),
  ('bcc497b4-079f-4b85-bc8e-2cca3ea71fb4', '29a10ffe-cb14-50aa-873a-0d2abf0ea403', 'obliques', 'primary', NULL),
  -- V-up
  ('cc1f0669-402c-4de4-b78d-bcd932d8c9bc', '0bf8239f-76b4-53df-a4d7-0879a0e5fbed', 'abs', 'primary', NULL),
  -- Dragon flag
  ('4bbfac5e-dcb9-4b45-bc26-6a31fb00c586', 'c20e16a8-f2bd-5a46-8eee-60ef431daa74', 'abs', 'primary', NULL),
  ('95114307-6656-43c7-8175-0de78770ed6a', 'c20e16a8-f2bd-5a46-8eee-60ef431daa74', 'obliques', 'secondary', 2),
  -- Dead bug
  ('614f458a-e4bb-44a5-897c-966f17331200', '841e7bbc-2dec-5a13-8906-2a9614ba1c16', 'abs', 'primary', NULL),
  ('7f340572-21ca-4bc8-a713-cdc648f811d6', '841e7bbc-2dec-5a13-8906-2a9614ba1c16', 'obliques', 'secondary', 2),
  -- Pallof press
  ('6af12b09-fe5c-49f7-9945-ad34880f10f8', '8dc162a6-04af-5090-8c80-4e17ebf3e391', 'obliques', 'primary', NULL),
  ('6b6f2544-262f-41cd-8e4d-3d92320db2f3', '8dc162a6-04af-5090-8c80-4e17ebf3e391', 'abs', 'secondary', 1),
  -- Cable side bend
  ('1deed66d-0a73-47d7-88af-cad97fc6c3b2', '5965fc31-aee0-5fdb-92a6-e50e9bad7e3d', 'obliques', 'primary', NULL),
  -- Machine torso rotation
  ('18fe93e4-84f5-4687-bdc3-93cf28114b79', '25a8b74c-653e-5638-a6a9-065057f557a3', 'obliques', 'primary', NULL)
  );
`;

export const migration0005: Migration = { id: 5, name: 'more exercises', sql };
