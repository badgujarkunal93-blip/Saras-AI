import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

async function main() {
  console.log('Seeding Vertex GDNA Proctored Learning Platform...');

  // 1. Create or update Demo Room
  const room = await db.room.upsert({
    where: { code: 'VTX-94A' },
    update: {},
    create: {
      code: 'VTX-94A',
      title: 'Vertex GDNA: Deep Learning & Neural Networks Specialization',
      description: 'Official MITAOE Vertex GDNA active cohort. Features video-based lecture curriculum with sequential seek-locking, MediaPipe camera proctoring, and 30-second timed checkpoint quizzes.',
      created_by: 'Mentor Lead',
    },
  });

  console.log(`✓ Room ready: ${room.title} (Code: ${room.code})`);

  // 2. Create Module 1
  const mod1 = await db.module.upsert({
    where: { id: 'vtx-mod-01' },
    update: {},
    create: {
      id: 'vtx-mod-01',
      room_id: room.id,
      title: 'Neural Networks: Foundation & Gradient Descent',
      description: 'Deconstruct how multi-layer perceptrons model complex manifolds through composition of affine transformations and non-linearities.',
      video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      total_duration_sec: 540,
      deadline_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days from now
      assignment_prompt: 'Implement a two-layer neural network from scratch using Python and NumPy (or PyTorch). Train it to classify the XOR logic gate, and verify that linear decision boundaries fail whereas hidden layers succeed. Commit your code to a public GitHub repository and submit your repository link.',
      assignment_deadline_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      is_published: true,
    },
  });

  // Segments for Module 1
  const seg1 = await db.videoSegment.upsert({
    where: { id: 'vtx-seg-01' },
    update: {},
    create: {
      id: 'vtx-seg-01',
      module_id: mod1.id,
      segment_index: 0,
      title: 'Perceptron Structure & Forward Activation',
      start_sec: 0,
      end_sec: 180,
      summary: 'Introduces artificial neurons, linear weighted sums, bias vectors, and activation functions like ReLU and Sigmoid.',
    },
  });

  await db.segmentQuiz.upsert({
    where: { id: 'vtx-quiz-01' },
    update: {},
    create: {
      id: 'vtx-quiz-01',
      segment_id: seg1.id,
      question_text: 'Why does stacking multiple purely linear layers without non-linear activations fail to expand model representational capacity?',
      options: JSON.stringify([
        'Composition of linear functions collapses mathematically to a single linear transformation',
        'Gradient magnitudes escalate to infinity on the first backward pass',
        'The loss surface becomes strictly convex preventing convergence',
        'Floating point precision degrades across multiple tensor matrix multiplications',
      ]),
      correct_index: 0,
      correct_answer: 'Composition of linear functions collapses mathematically to a single linear transformation',
      explanation: 'Matrix multiplication is associative: W2 * (W1 * x) = (W2 * W1) * x = W_combined * x.',
      time_limit_sec: 30,
      points: 10,
    },
  });

  const seg2 = await db.videoSegment.upsert({
    where: { id: 'vtx-seg-02' },
    update: {},
    create: {
      id: 'vtx-seg-02',
      module_id: mod1.id,
      segment_index: 1,
      title: 'Loss Landscapes & Empirical Risk Minimization',
      start_sec: 180,
      end_sec: 360,
      summary: 'Examines mean squared error and cross-entropy loss functions, along with gradient vectors pointing in directions of steepest ascent.',
    },
  });

  await db.segmentQuiz.upsert({
    where: { id: 'vtx-quiz-02' },
    update: {},
    create: {
      id: 'vtx-quiz-02',
      segment_id: seg2.id,
      question_text: 'In standard Gradient Descent, what direction does the negative gradient vector (-∇L) represent?',
      options: JSON.stringify([
        'The direction of steepest instantaneous descent in the loss surface',
        'The direction perpendicular to the global minimum contour',
        'The eigenvector corresponding to maximum Hessian curvature',
        'The exact trajectory towards the nearest saddle point',
      ]),
      correct_index: 0,
      correct_answer: 'The direction of steepest instantaneous descent in the loss surface',
      explanation: 'The gradient vector ∇L points in the direction of steepest increase; stepping in -∇L minimizes loss.',
      time_limit_sec: 30,
      points: 10,
    },
  });

  const seg3 = await db.videoSegment.upsert({
    where: { id: 'vtx-seg-03' },
    update: {},
    create: {
      id: 'vtx-seg-03',
      module_id: mod1.id,
      segment_index: 2,
      title: 'Backpropagation & Reverse-Mode Differentiation',
      start_sec: 360,
      end_sec: 540,
      summary: 'Details the multivariate chain rule allowing gradients computed at outputs to propagate backward through intermediate activations to update parameter tensors.',
    },
  });

  await db.segmentQuiz.upsert({
    where: { id: 'vtx-quiz-03' },
    update: {},
    create: {
      id: 'vtx-quiz-03',
      segment_id: seg3.id,
      question_text: 'How does reverse-mode automatic differentiation compute parameter gradients more efficiently than forward-mode for neural networks?',
      options: JSON.stringify([
        'It computes gradients with respect to all millions of inputs/weights in a single backward pass from a scalar loss',
        'It eliminates matrix transposition during jacobian-vector products',
        'It skips computing partial derivatives for inactive hidden units',
        'It evaluates forward pass activations in constant O(1) memory',
      ]),
      correct_index: 0,
      correct_answer: 'It computes gradients with respect to all millions of inputs/weights in a single backward pass from a scalar loss',
      explanation: 'For functions mapping R^N -> R (scalar loss with many parameters), reverse mode requires only one backward sweep.',
      time_limit_sec: 30,
      points: 10,
    },
  });

  console.log('✓ Module 1 & 3 Checkpoint Quizzes seeded');

  // 3. Create Resources
  await db.resource.createMany({
    data: [
      {
        room_id: room.id,
        title: 'PyTorch Deep Learning Starter Kit (CUDA 12.4 Setup)',
        category: 'repo',
        url: 'https://github.com/pytorch/examples',
        tags: JSON.stringify(['PyTorch', 'CUDA', 'Starter', 'MLP']),
      },
      {
        room_id: room.id,
        title: 'Vertex GDNA Academic Syllabus & Integrity Guidelines',
        category: 'doc',
        url: 'https://developers.google.com/machine-learning',
        tags: JSON.stringify(['Guidelines', 'Syllabus', 'Vertex GDNA']),
      },
      {
        room_id: room.id,
        title: '3Blue1Brown Neural Networks Interactive Visualizer',
        category: 'asset',
        url: 'https://www.3blue1brown.com/topics/neural-networks',
        tags: JSON.stringify(['Visualizer', 'Math', 'Interactive']),
      },
    ],
  });

  console.log('✓ Curated resources seeded');

  // 4. Create Community Posts
  await db.communityPost.createMany({
    data: [
      {
        room_id: room.id,
        module_id: mod1.id,
        user_name: 'Sukrut Dusane',
        user_id: 'usr_sukrut',
        video_timestamp_sec: 215,
        content: 'At timestamp @03:35, why does cross-entropy loss provide steeper gradients than MSE when the output probability is completely wrong?',
        is_resolved: true,
      },
      {
        room_id: room.id,
        module_id: mod1.id,
        user_name: 'Maya Patel',
        user_id: 'usr_maya',
        video_timestamp_sec: 420,
        content: 'Regarding backpropagation at @07:00: how does vanishing gradient manifest when using deep stacks of Sigmoid activations versus LeakyReLU?',
        is_resolved: false,
      },
    ],
  });

  console.log('✓ Community doubt threads seeded');

  // 5. Seed Demo Students & Leaderboard Progress
  const students = [
    { id: 'usr_sukrut', name: 'Sukrut Dusane', completed: true, flags: 0, score: 100, points: 30, compOffset: 3600000 },
    { id: 'usr_kunal', name: 'Kunal Badgujar', completed: true, flags: 1, score: 95, points: 30, compOffset: 7200000 },
    { id: 'usr_maya', name: 'Maya Patel', completed: true, flags: 0, score: 100, points: 20, compOffset: 10800000 },
    { id: 'usr_alex', name: 'Alex Chen', completed: false, flags: 4, score: 65, points: 10, compOffset: null },
  ];

  for (const s of students) {
    await db.roomMember.upsert({
      where: { room_id_user_id: { room_id: room.id, user_id: s.id } },
      update: {},
      create: { room_id: room.id, user_id: s.id, user_name: s.name },
    });

    const compDate = s.compOffset ? new Date(Date.now() - s.compOffset) : null;

    await db.studentProgress.upsert({
      where: { user_id_module_id: { user_id: s.id, module_id: mod1.id } },
      update: {},
      create: {
        user_id: s.id,
        user_name: s.name,
        module_id: mod1.id,
        current_segment_index: s.completed ? 2 : 1,
        max_watched_sec: s.completed ? 540 : 220,
        completed_segments: s.completed ? JSON.stringify(['vtx-seg-01', 'vtx-seg-02', 'vtx-seg-03']) : JSON.stringify(['vtx-seg-01']),
        quiz_points: s.points,
        video_completed_at: compDate,
        assignment_submission_url: s.completed ? `https://github.com/${s.name.toLowerCase().replace(' ', '')}/neural-net-xor` : null,
        assignment_submitted_at: compDate,
        total_flags: s.flags,
        focus_integrity_score: s.score,
        status: s.flags > 3 ? 'under_review' : s.completed ? 'completed' : 'in_progress',
      },
    });

    if (s.flags > 0) {
      await db.proctorFlag.create({
        data: {
          user_id: s.id,
          user_name: s.name,
          module_id: mod1.id,
          flag_type: s.flags > 3 ? 'TAB_SWITCH' : 'NO_FACE',
          video_timestamp_sec: 140,
          details: s.flags > 3 ? 'Repeated tab switches detected (>3 flags triggers review)' : 'Student looked away momentarily',
        },
      });
    }
  }

  console.log('✓ Students, progress, and leaderboard seeded successfully!');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
