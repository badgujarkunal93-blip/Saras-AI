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

  // 1b. Seed FY Batches
  const batchA = await db.fYBatch.upsert({
    where: { code: 'FY-2026-A' },
    update: {},
    create: {
      name: 'FY 2026 Batch Alpha',
      code: 'FY-2026-A',
      division: 'Division 1',
      academic_year: '2025-2026',
      mentor_name: 'Sukrut Dusane (Mentor Lead)',
    },
  });

  const batchB = await db.fYBatch.upsert({
    where: { code: 'FY-2026-B' },
    update: {},
    create: {
      name: 'FY 2026 Batch Beta',
      code: 'FY-2026-B',
      division: 'Division 2',
      academic_year: '2025-2026',
      mentor_name: 'Kunal Badgujar (Mentor)',
    },
  });

  console.log(`✓ FY Batches ready: ${batchA.code}, ${batchB.code}`);

  // 1c. Seed Scoring Matrix and Proctoring Policies
  await db.pointsConfig.upsert({
    where: { id: 'default_points_config' },
    update: {},
    create: {
      id: 'default_points_config',
      video_points: 100,
      quiz_points: 50,
      task_points: 75,
      module_points: 150,
      on_time_bonus: 25,
      clean_session_bonus: 25,
      optional_challenge: 50,
    },
  });

  await db.proctorPolicyConfig.upsert({
    where: { id: 'default_proctor_policy' },
    update: {},
    create: {
      id: 'default_proctor_policy',
      allow_pause: true,
      require_fullscreen: false,
      max_violation_threshold: 3,
      action_on_threshold: 'restart',
      phone_detection_enabled: true,
      min_confidence: 0.70,
    },
  });

  // 2. Create Module 1
  const mod1 = await db.module.upsert({
    where: { id: 'vtx-mod-01' },
    update: {
      batch_id: batchA.id,
      is_mandatory: true,
    },
    create: {
      id: 'vtx-mod-01',
      room_id: room.id,
      batch_id: batchA.id,
      is_mandatory: true,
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

    // Seed UserProfile with role, batch, and points
    const totalCalcPoints = (s.completed ? 150 : 0) + (s.points * 5) + (s.flags === 0 && s.completed ? 50 : 0);
    await db.userProfile.upsert({
      where: { id: `profile_${s.id}` },
      update: {
        batch_id: batchA.id,
        division: 'Division 1',
        points: totalCalcPoints,
      },
      create: {
        id: `profile_${s.id}`,
        user_id: s.id,
        name: s.name,
        email: `${s.id.replace('usr_', '')}@saras.ai`,
        role: s.id === 'usr_sukrut' ? 'admin' : s.id === 'usr_kunal' ? 'mentor' : 'student',
        status: 'active',
        batch_id: batchA.id,
        division: 'Division 1',
        points: totalCalcPoints,
      },
    });

    // Seed Point Transactions
    if (s.completed) {
      await db.pointTransaction.create({
        data: {
          user_id: s.id,
          user_name: s.name,
          amount: 150,
          activity_type: 'video_completion',
          reference_id: mod1.id,
          description: 'Completed video: Neural Networks: Foundation & Gradient Descent',
        },
      });

      if (s.flags === 0) {
        await db.pointTransaction.create({
          data: {
            user_id: s.id,
            user_name: s.name,
            amount: 25,
            activity_type: 'clean_session',
            reference_id: mod1.id,
            description: 'Clean Proctoring Session Bonus (0 Flags)',
          },
        });
      }
    }
  }

  // 5b. Seed Hands-On Learning Tasks
  const task1 = await db.learningTask.upsert({
    where: { id: 'vtx-task-01' },
    update: {},
    create: {
      id: 'vtx-task-01',
      batch_id: batchA.id,
      module_id: mod1.id,
      title: 'XOR Multi-Layer Perceptron From Scratch',
      description: 'Implement a two-layer neural network from scratch using Python and NumPy to train and verify non-linear separation on the XOR dataset. Submit your public GitHub repository.',
      points: 75,
      deadline_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      is_active: true,
    },
  });

  const task2 = await db.learningTask.upsert({
    where: { id: 'vtx-task-02' },
    update: {},
    create: {
      id: 'vtx-task-02',
      batch_id: batchA.id,
      title: 'Three.js Custom Vertex & Fragment Shader Pipeline',
      description: 'Write custom WebGL GLSL shaders inside a Three.js scene showing real-time normal displacement mapping and Phong specular lighting model.',
      points: 100,
      deadline_at: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      is_active: true,
    },
  });

  // Sample submission for Sukrut and Kunal
  await db.taskSubmission.upsert({
    where: { task_id_user_id: { task_id: task1.id, user_id: 'usr_sukrut' } },
    update: {},
    create: {
      task_id: task1.id,
      user_id: 'usr_sukrut',
      user_name: 'Sukrut Dusane',
      submission_url: 'https://github.com/sukrut/neural-net-xor',
      notes: 'Implemented NumPy forward and backward pass with binary cross-entropy loss.',
      status: 'approved',
      points_awarded: 75,
      grade: 100,
      feedback: 'Flawless math formulation and clean vectorization!',
    },
  });

  console.log(`✓ Learning Tasks & Submissions seeded: ${task1.title}`);

  // 6. Seed Discord-Inspired Campus Channels
  const annChan = await db.channel.upsert({
    where: { room_id_name: { room_id: room.id, name: 'announcements' } },
    update: {},
    create: {
      room_id: room.id,
      name: 'announcements',
      type: 'announcement',
      topic: 'Official faculty notices and cohort milestone schedules',
      order_index: 0,
    },
  });

  const genChan = await db.channel.upsert({
    where: { room_id_name: { room_id: room.id, name: 'general-chat' } },
    update: {},
    create: {
      room_id: room.id,
      name: 'general-chat',
      type: 'text',
      topic: 'Cohort peer discussions, study groups, and technical brainstorming',
      order_index: 1,
    },
  });

  // Seed sample announcements message
  await db.channelMessage.create({
    data: {
      channel_id: annChan.id,
      user_id: 'usr_sukrut',
      user_name: 'Sukrut Dusane (Admin)',
      user_role: 'admin',
      content: '⚡ Welcome to Vertex GDNA Cohort 2026! Module 1 on Neural Networks & Gradient Descent is live. Complete the proctored checkpoints and submit your XOR deliverable before Sunday 23:59 IST.',
      is_pinned: true,
      attachments: '[]',
      reactions: JSON.stringify({ '🚀': ['usr_kunal', 'usr_maya', 'usr_alex'] }),
    },
  });

  await db.channelMessage.create({
    data: {
      channel_id: genChan.id,
      user_id: 'usr_maya',
      user_name: 'Maya Patel',
      user_role: 'student',
      content: 'Has anyone tested the decision boundary on the 4-quadrant XOR dataset with different learning rates?',
      attachments: '[]',
      reactions: JSON.stringify({ '👍': ['usr_kunal'] }),
    },
  });

  await db.channelMessage.create({
    data: {
      channel_id: genChan.id,
      user_id: 'usr_kunal',
      user_name: 'Kunal Badgujar',
      user_role: 'mentor',
      content: 'Try learning rate 0.1 with momentum 0.9. Standard SGD without momentum can oscillate on the narrow ravines of the XOR error surface.',
      attachments: '[]',
      reactions: JSON.stringify({ '🔥': ['usr_maya', 'usr_sukrut'] }),
    },
  });

  // 7. Seed Dedicated Doubt Desk Thread with AI & Mentor Responses
  const doubt1 = await db.doubtThread.create({
    data: {
      room_id: room.id,
      module_id: mod1.id,
      user_id: 'usr_alex',
      user_name: 'Alex Chen',
      title: 'Backpropagation Gradient Vanishing with Sigmoid in Deep Stacks',
      content: 'When training networks with more than 4 sigmoid layers, the gradients in the earliest layers decay toward 1e-6. Why is ReLU preferred over Sigmoid in deep networks?',
      video_timestamp_sec: 240,
      status: 'mentor_resolved',
      ai_suggestion: `### AI Teaching Assistant Guidance
**Core Mathematical Reason:** The derivative of the sigmoid function $\\sigma'(z) = \\sigma(z)(1 - \\sigma(z))$ has a maximum value of $0.25$ at $z=0$.
When backpropagating through $L$ layers via the chain rule:
$$\\frac{\\partial L}{\\partial W^{(1)}} \\propto \\prod_{l=1}^L \\sigma'(z^{(l)})$$
Since each term is at most $0.25$, multiplying $4$ sigmoid derivatives results in $(0.25)^4 = 0.0039$, causing gradients to vanish exponentially.

**ReLU Advantage:** $\\text{ReLU}'(z) = 1$ for all $z > 0$, propagating gradients through positive activations with unity scale without attenuation.`,
      resolved_at: new Date(),
      resolved_by: 'usr_kunal',
    },
  });

  await db.doubtReply.create({
    data: {
      thread_id: doubt1.id,
      user_id: 'usr_kunal',
      user_name: 'Kunal Badgujar (Mentor)',
      user_role: 'mentor',
      content: 'Precisely! Also make sure to initialize weights using He/Kaiming initialization when using ReLU instead of Xavier/Glorot.',
      is_accepted: true,
      upvotes: 4,
    },
  });

  // 8. Seed NotebookLM Study Space with Grounded Sources
  const studySpace = await db.studySpace.create({
    data: {
      user_id: 'usr_sukrut',
      user_name: 'Sukrut Dusane',
      title: 'Neural Networks & Deep Learning Core Foundations',
      description: 'Grounded workspace containing foundational lecture notes, backpropagation derivations, and attention mechanism mathematics.',
      is_shared: true,
    },
  });

  const source1 = await db.studySource.create({
    data: {
      study_space_id: studySpace.id,
      title: 'Backpropagation Derivation & Chain Rule Dynamics.pdf',
      source_type: 'pdf',
      file_size: 1048576,
      status: 'ready',
      raw_text: `Backpropagation is an application of the multivariate chain rule from calculus to compute the gradient of a scalar loss function with respect to every weight tensor in a computational graph.
In a feedforward neural network with layers l = 1, ..., L:
Forward Pass:
z^[l] = W^[l] a^[l-1] + b^[l]
a^[l] = g^[l](z^[l])

Backward Pass Error Vectors:
delta^[L] = nabla_a J hadamard g'^[L](z^[L])
delta^[l] = (W^[l+1]^T delta^[l+1]) hadamard g'^[l](z^[l])

Weight Gradient:
frac{partial J}{partial W^[l]} = delta^[l] (a^[l-1])^T
Bias Gradient:
frac{partial J}{partial b^[l]} = delta^[l]

Crucially, dynamic programming allows the reuse of delta vectors across successive layers, turning an otherwise O(2^L) path computation into an efficient O(W) algorithmic complexity.`,
      summary: 'Mathematical formulation of the forward and backward pass in multi-layer perceptrons, defining delta error vectors and tensor Jacobians.',
    },
  });

  const studyConv = await db.studyConversation.create({
    data: {
      study_space_id: studySpace.id,
      title: 'Core Math Q&A',
    },
  });

  await db.studyMessage.create({
    data: {
      conversation_id: studyConv.id,
      role: 'user',
      content: 'How does dynamic programming reduce backpropagation computational complexity?',
      citations: '[]',
    },
  });

  await db.studyMessage.create({
    data: {
      conversation_id: studyConv.id,
      role: 'assistant',
      content: `Based on **Backpropagation Derivation & Chain Rule Dynamics.pdf**:

Dynamic programming avoids the combinatorial explosion of paths when calculating derivatives through deep layers:
1. Instead of recomputing derivatives from the loss to layer $l$ for every single parameter path independently, backpropagation computes an intermediate error vector $\\delta^{[l]} = (W^{[l+1]T} \\delta^{[l+1]}) \\odot g'^{[l]}(z^{[l]})$ once per layer.
2. It then reuses this $\\delta^{[l]}$ vector to calculate all parameter gradients $\\frac{\\partial J}{\\partial W^{[l]}} = \\delta^{[l]} (a^{[l-1]})^T$ and $\\frac{\\partial J}{\\partial b^{[l]}} = \\delta^{[l]}$ simultaneously.

This transforms the computational complexity from exponential $\\mathcal{O}(2^L)$ down to linear in the number of weights $\\mathcal{O}(|W|)$.`,
      citations: JSON.stringify([
        {
          source_id: source1.id,
          source_title: source1.title,
          excerpt: 'Crucially, dynamic programming allows the reuse of delta vectors across successive layers, turning an otherwise O(2^L) path computation into an efficient O(W) algorithmic complexity.',
          page_or_time: 'Section 2 (Complexity Bounds)',
        },
      ]),
    },
  });

  await db.studyNote.create({
    data: {
      study_space_id: studySpace.id,
      title: 'Key Formula: Layer Error Vector Recurrence',
      content: 'delta^[l] = (W^[l+1]^T * delta^[l+1]) hadamard g\'^[l](z^[l]). Remember to check transpose orientation when writing GPU CUDA kernels!',
    },
  });

  console.log('✓ Campus Channels, Doubt Threads, and NotebookLM Study Space seeded successfully!');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
