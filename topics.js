/* TeachBack topic library — curated concept graphs, misconceptions and quizzes.
   Built for Ryze Hacks 2026. Misconception triggers are contiguous phrases
   matched per clause with negation awareness (see engine.js). */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) { module.exports = factory(); }
  else { root.TeachBackTopics = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {

const TOPICS = [
  {
    id: 'photosynthesis',
    title: 'Photosynthesis',
    subject: 'Biology',
    tagline: 'How plants make their own food from sunlight.',
    prompt: 'Teach Nova how photosynthesis works. What goes in, what comes out, and where does it happen?',
    concepts: [
      { id: 'light', label: 'Sunlight + chlorophyll', summary: 'Plants capture sunlight with chlorophyll, the green pigment in leaves.', keywords: ['sunlight', 'light', 'chlorophyll', 'green', 'pigment', 'leaf', 'leaves'], ask: 'Wait — why are leaves green? And what actually catches the sunlight?', hint: 'Think about the green stuff in leaves and what it does with light.' },
      { id: 'inputs', label: 'Water + carbon dioxide in', summary: 'The inputs are water from the roots and carbon dioxide from the air.', keywords: ['water', 'roots', 'carbon dioxide', 'co2', 'air', 'stomata'], ask: 'So what does the plant actually take in? Is it eating the soil?', hint: 'Two things come in — one from the roots, one from the air.' },
      { id: 'glucose', label: 'Glucose is the food', summary: 'The plant makes glucose, a sugar, which is its food and store of energy.', keywords: ['glucose', 'sugar', 'food', 'energy', 'makes', 'produce', 'produces'], ask: "If plants don't eat like we do, where does their food come from?", hint: 'The plant builds its own food — a kind of sugar.' },
      { id: 'oxygen', label: 'Oxygen released', summary: 'Oxygen is released as a byproduct, and it comes from splitting water molecules.', keywords: ['oxygen', 'released', 'byproduct', 'give off', 'gives off'], ask: 'I heard plants give off oxygen — where does that oxygen come from?', hint: 'Oxygen leaves the plant. Which input does it come from — the water or the CO2?' },
      { id: 'where', label: 'Happens in chloroplasts', summary: 'It happens in chloroplasts, tiny green structures inside leaf cells.', keywords: ['chloroplast', 'chloroplasts', 'leaf', 'cells', 'inside'], ask: 'Where inside the plant does all this happen? In the roots? The stem?', hint: "It's a tiny structure inside leaf cells." },
      { id: 'energy', label: 'Light to chemical energy', summary: 'Light energy is converted into chemical energy stored in glucose.', keywords: ['light energy', 'chemical energy', 'converted', 'convert', 'stored', 'store'], ask: "Energy can't just appear — so where does the energy in the sugar come from?", hint: 'Energy changes form: light becomes chemical.' }
    ],
    misconceptions: [
      { id: 'soil-food', triggers: [['eat dirt'], ['eats dirt'], ['feed on the soil'], ['food comes from soil'], ['meals from dirt'], ['food from the soil'], ['food from soil'], ['eat soil'], ['eats soil'], ['soil feeds'], ['absorb food from'], ['food comes from the soil']], say: 'Hold on — if plants get food from the soil, why do they need sunlight at all? What would happen to a plant kept in the dark but in rich soil?', fix: 'Plants make their own food (glucose) from sunlight, water and CO2. Soil gives them water and minerals — not food.', concept: 'glucose' },
      { id: 'breathe-backwards', triggers: [['breathe in oxygen'], ['breathes in oxygen'], ['inhale oxygen'], ['inhales oxygen'], ['take in oxygen and release carbon']], say: "Wait, I thought plants breathe in CO2 and breathe out oxygen — is that backwards? What do they take in during the day?", fix: 'In daylight plants take in CO2 and release oxygen. (They also respire like us, but photosynthesis dominates.)', concept: 'inputs' },
      { id: 'night', triggers: [['photosynthesis at night'], ['photosynthesize at night'], ['photosynthesis in the dark'], ['photosynthesis happens at night'], ['photosynthesis during the night']], say: 'Can photosynthesis happen at night? What would power it without light?', fix: 'Photosynthesis needs light — it stops in the dark.', concept: 'light' }
    ],
    quiz: [
      { q: 'What is the main product of photosynthesis that the plant uses as food?', choices: ['Oxygen', 'Glucose', 'Carbon dioxide', 'Chlorophyll'], answer: 1, explain: 'Glucose is the sugar the plant makes and stores as chemical energy.', concept: 'glucose' },
      { q: 'Where does the oxygen released by a plant come from?', choices: ['Carbon dioxide', 'The soil', 'Water molecules', 'Sunlight'], answer: 2, explain: "The O2 comes from splitting water molecules; the CO2's oxygen ends up in the glucose.", concept: 'oxygen' },
      { q: 'Which pigment captures sunlight in a leaf?', choices: ['Melanin', 'Carotene', 'Chlorophyll', 'Hemoglobin'], answer: 2, explain: 'Chlorophyll is the green pigment that absorbs light for photosynthesis.', concept: 'light' },
      { q: 'What two things does a plant take in for photosynthesis?', choices: ['Oxygen and soil', 'Water and carbon dioxide', 'Glucose and sunlight', 'Minerals and oxygen'], answer: 1, explain: 'Water comes up from the roots and carbon dioxide enters from the air.', concept: 'inputs' },
      { q: 'Inside a leaf cell, where does photosynthesis happen?', choices: ['In the nucleus', 'In chloroplasts', 'In the roots', 'In the cell wall'], answer: 1, explain: 'Chloroplasts are the tiny green structures that hold the chlorophyll.', concept: 'where' },
      { q: 'The energy stored in glucose originally came from…', choices: ['The soil', 'Water', 'Sunlight', 'Oxygen'], answer: 2, explain: 'Light energy is converted into chemical energy stored in glucose.', concept: 'energy' }
    ],
    stretch: 'If a plant is kept under green light only, would it photosynthesize well? Why or why not?'
  },
  {
    id: 'newton',
    title: "Newton's Laws of Motion",
    subject: 'Physics',
    tagline: 'Why things move, stop, and push back.',
    prompt: 'Teach Nova Newton’s three laws. Why does a moving object stop, and why is a heavy box harder to push?',
    concepts: [
      { id: 'inertia', label: 'Inertia (1st law)', summary: 'An object keeps its state of motion unless a net force acts on it.', keywords: ['inertia', 'stay', 'rest', 'moving', 'unless', 'net force'], ask: 'If I slide a book across a table, why does it stop? Is something pushing it?', hint: 'Things keep doing what they are doing — unless something stops them.' },
      { id: 'fma', label: 'F = ma (2nd law)', summary: 'Force equals mass times acceleration: a bigger force or a smaller mass means bigger acceleration.', keywords: ['force', 'mass', 'acceleration', 'f=ma', 'heavier', 'bigger force'], ask: 'Why is a heavy shopping cart harder to get moving than a light one? What decides how fast it speeds up?', hint: 'Three things are linked: force, mass, and how fast speed changes.' },
      { id: 'action', label: 'Action-reaction (3rd law)', summary: 'Every action has an equal and opposite reaction, acting on different objects.', keywords: ['action', 'reaction', 'equal', 'opposite', 'pair', 'push back'], ask: 'When I push against a wall, the wall pushes back — but I don’t fly backwards. Why not?', hint: 'The two forces are equal — but they push on different things.' },
      { id: 'netforce', label: 'Net force decides', summary: 'Only the net, unbalanced force changes motion; balanced forces cancel out.', keywords: ['net force', 'balanced', 'unbalanced', 'cancel'], ask: 'If two people push a box equally from opposite sides, does it move?', hint: 'Add the pushes up — what is left over?' },
      { id: 'massweight', label: 'Mass vs weight', summary: 'Mass is the amount of matter; weight is the force of gravity on that mass.', keywords: ['mass', 'weight', 'gravity', 'matter', 'kilogram', 'newton'], ask: 'Would you weigh the same on the Moon? Would your mass change?', hint: 'One of them changes when gravity changes. The other does not.' },
      { id: 'friction', label: 'Friction opposes motion', summary: 'Friction opposes motion and is why sliding objects slow down.', keywords: ['friction', 'oppose', 'slow', 'surface', 'rough'], ask: 'Why does a hockey puck slide so far on ice but a box stops quickly on carpet?', hint: 'Something invisible grabs the sliding object — what is it?' }
    ],
    misconceptions: [
      { id: 'heavy-falls', triggers: [['heavier objects fall faster'], ['heavy objects fall faster'], ['heavier fall faster'], ['heavier falls faster'], ['heavy ball falls faster'], ['heavier things fall faster'], ['fall quicker'], ['falls quicker'], ['heavier', 'fall quicker'], ['drop faster'], ['drops faster'], ['weighs more', 'faster']], say: 'So a heavy ball falls faster than a light one? What about a hammer and a feather dropped on the Moon?', fix: 'In free fall with no air, all objects accelerate at the same rate. Air resistance is what makes feathers fall slowly.', concept: 'fma' },
      { id: 'force-move', triggers: [['force to keep', 'moving'], ['constant force', 'moving'], ['force keeps it moving'], ['push to keep', 'moving'], ['force is needed to keep']], say: "Do you need a constant push to keep something moving? What happens in deep space, where there is no friction?", fix: "No — Newton's first law: without friction, a moving object keeps moving with no force needed.", concept: 'inertia' },
      { id: 'cancel', unless: ['balanced', 'net force', 'equally', 'equal pushes', 'two people push'], triggers: [['action and reaction', 'cancel'], ['cancel out'], ['cancel each other'], ['forces cancel']], say: 'If action and reaction cancel out, how does anything ever move?', fix: 'They act on different objects, so they never cancel for a single object.', concept: 'action' }
    ],
    quiz: [
      { q: 'A 2 kg object accelerates at 3 m/s². What force is acting on it?', choices: ['1.5 N', '5 N', '6 N', '9 N'], answer: 2, explain: 'F = m × a = 2 × 3 = 6 N.', concept: 'fma' },
      { q: 'An astronaut pushes a wall in space and floats backwards. Why?', choices: ['The wall is magnetic', 'Action and reaction', 'Gravity pulls them back', 'Friction with the air'], answer: 1, explain: 'The astronaut pushes the wall; the wall pushes the astronaut back with an equal force.', concept: 'action' },
      { q: 'A car cruises at a steady speed on a flat road. The net force on it is…', choices: ['Zero', 'Equal to the engine force', 'Equal to the friction force', 'Always forward'], answer: 0, explain: 'Steady speed means no acceleration, so the forces are balanced and the net force is zero.', concept: 'netforce' },
      { q: 'A puck slides on perfectly smooth ice with no friction. It will…', choices: ['Slow down and stop', 'Keep moving at the same speed', 'Speed up', 'Move in a circle'], answer: 1, explain: 'Inertia: with no net force, motion does not change.', concept: 'inertia' },
      { q: 'On the Moon, compared with Earth, your mass and weight…', choices: ['Both decrease', 'Mass stays the same, weight decreases', 'Mass decreases, weight stays the same', 'Both stay the same'], answer: 1, explain: 'Mass is the amount of matter; weight depends on gravity, which is weaker on the Moon.', concept: 'massweight' },
      { q: 'Why does a sliding box eventually stop on carpet?', choices: ['Gravity pulls it down', 'It runs out of force', 'Friction opposes its motion', 'The carpet absorbs its mass'], answer: 2, explain: 'Friction between the surfaces opposes the motion and slows the box.', concept: 'friction' }
    ],
    stretch: 'A rocket in deep space fires its engine for 10 seconds, then stops. What happens to its speed after the engine stops?'
  },
  {
    id: 'binary-search',
    title: 'Binary Search',
    subject: 'Computer Science',
    tagline: 'Find anything in a sorted list in a handful of steps.',
    prompt: 'Teach Nova how binary search works. How do you find one number in a sorted list of a million without checking them all?',
    concepts: [
      { id: 'sorted', label: 'Sorted list required', summary: 'Binary search only works on a sorted list.', keywords: ['sorted', 'order', 'ascending', 'arranged'], ask: 'Could I use binary search on a shuffled deck of cards? Why or why not?', hint: 'The trick only works if the list is in order first.' },
      { id: 'halve', label: 'Halve the list each step', summary: 'Each step compares the middle element and discards half of the remaining list.', keywords: ['middle', 'half', 'discard', 'eliminate', 'compare'], ask: 'After one guess, how much of the list can you throw away?', hint: 'One comparison lets you delete a huge chunk at once.' },
      { id: 'decide', label: 'Too big? Go left. Too small? Go right.', summary: 'If the middle is too big, search the left half; if too small, search the right half.', keywords: ['bigger', 'smaller', 'left', 'right', 'greater', 'less'], ask: "The middle number is 50 and I'm looking for 30 — which half do I search next?", hint: 'The middle value tells you which side to keep.' },
      { id: 'logn', label: 'About log2(n) steps', summary: 'It takes about log base 2 of n steps, so doubling the list adds just one step.', keywords: ['log', 'logarithm', 'steps', 'double', 'one more'], ask: 'If a list grows from 1,000 to 1,000,000 items, how many more steps does binary search need?', hint: 'Doubling the list costs almost nothing extra.' },
      { id: 'vslinear', label: 'Much faster than linear search', summary: 'Linear search checks each item one by one; binary search is far faster on big sorted lists.', keywords: ['linear', 'one by one', 'check', 'slower', 'faster'], ask: 'Why not just check every item from the start? When is that actually better?', hint: 'Compare checking one by one with cutting the list in half.' },
      { id: 'notfound', label: 'Empty range = not there', summary: 'If the search range becomes empty, the item is not in the list.', keywords: ['empty', 'not found', 'absent', 'missing', 'no more'], ask: "How do you know the item isn't there at all, instead of just not found yet?", hint: 'At some point there is nothing left to check.' }
    ],
    misconceptions: [
      { id: 'any-list', unless: ['must sort', 'sort it first', 'needs sorting', 'has to be sorted'], triggers: [['any list'], ['works on unsorted'], ['even on an unsorted'], ['on an unsorted list'], ['shuffled list'], ['shuffled deck'], ['shuffled data'], ['no need to sort'], ['work on unsorted'], ['unsorted list works'], ['list that is not sorted'], ['not sorted list'], ['any order']], say: 'So binary search works on any list, sorted or not? What happens if the middle comparison points you the wrong way?', fix: 'The halving logic assumes sorted order. On an unsorted list it can wrongly discard the half containing the answer.', concept: 'sorted' },
      { id: 'checks-every', unless: ['linear search checks', 'linear search check', 'linear search looks'], triggers: [['every element'], ['each element'], ['all the elements'], ['every item'], ['each item'], ['all the items'], ['looks at all']], say: 'Does binary search look at every element? Then how is it faster than checking one by one?', fix: 'It checks only about log2(n) elements — it skips whole halves at a time.', concept: 'halve' },
      { id: 'always-fast', triggers: [['always fast'], ['always faster'], ['always the fastest'], ['always instant'], ['instantly', 'always']], say: 'Is binary search always fast? What if the list is not sorted and you have to sort it first?', fix: 'Sorting costs O(n log n) — binary search only pays off when the list is already sorted or searched many times.', concept: 'logn' }
    ],
    quiz: [
      { q: 'A sorted list has 1,000 items. Roughly how many steps does binary search need at most?', choices: ['10', '100', '500', '1,000'], answer: 0, explain: '2^10 = 1,024, so about 10 halvings cover 1,000 items.', concept: 'logn' },
      { q: 'Binary search on [2, 5, 9, 14, 20, 31] for target 14. Which value is checked first?', choices: ['2', '5', '9', '14'], answer: 2, explain: 'The middle of 6 items is index 2, value 9. 14 is bigger, so we go right.', concept: 'decide' },
      { q: 'Why can’t binary search reliably find 7 in [1, 9, 4, 2, 8]?', choices: ['The list is too short', 'It checks every element anyway', 'The halving assumes the list is sorted', 'It needs a bigger target'], answer: 2, explain: 'Each comparison decides which half to discard — that only makes sense in sorted order.', concept: 'sorted' },
      { q: 'After one comparison in binary search, how much of the list can you discard?', choices: ['One item', 'About half', 'Nothing yet', 'All but one item'], answer: 1, explain: 'Each step discards half of the remaining list.', concept: 'halve' },
      { q: 'Why is binary search so much faster than linear search on a big sorted list?', choices: ['It checks items in a smarter order one by one', 'It halves the search space every step instead of checking each item', 'It uses a faster computer', 'It guesses the answer'], answer: 1, explain: 'Linear search checks item by item; binary search throws away half each step.', concept: 'vslinear' },
      { q: 'How does binary search know the target is not in the list?', choices: ['It checks the last item twice', 'The search range becomes empty', 'It asks the user', 'It never knows'], answer: 1, explain: 'When nothing is left to check, the item is not there.', concept: 'notfound' }
    ],
    stretch: 'How would you adapt binary search to find a word in a dictionary when you can only open random pages?'
  },
  {
    id: 'supply-demand',
    title: 'Supply and Demand',
    subject: 'Economics',
    tagline: 'Why prices move — and who wins when they do.',
    prompt: 'Teach Nova supply and demand. Why do concert tickets sell out instantly and then cost triple online?',
    concepts: [
      { id: 'demand', label: 'Demand falls as price rises', summary: 'As price rises, quantity demanded falls, and vice versa.', keywords: ['price', 'demand', 'falls', 'rises', 'higher', 'lower', 'buy less'], ask: 'If concert tickets doubled in price, would more or fewer people want them? Why?', hint: 'When something costs more, what do buyers usually do?' },
      { id: 'supply', label: 'Supply rises as price rises', summary: 'As price rises, quantity supplied rises — producers want to sell more.', keywords: ['supply', 'producers', 'sell more', 'higher price', 'produce'], ask: 'If the price of handmade bracelets tripled, what would sellers do?', hint: 'Higher prices make producing more attractive.' },
      { id: 'equilibrium', label: 'Equilibrium clears the market', summary: 'Equilibrium is where supply meets demand — the market clears with no shortage or surplus.', keywords: ['equilibrium', 'meet', 'balance', 'clears', 'market price'], ask: 'What happens when the price is set exactly where buyers and sellers agree?', hint: 'There is a price where the amount buyers want equals the amount sellers offer.' },
      { id: 'shortage', label: 'Shortage and surplus', summary: 'A price below equilibrium causes a shortage; a price above it causes a surplus.', keywords: ['shortage', 'surplus', 'too low', 'too high', 'not enough', 'leftover'], ask: 'If a shop prices a popular game way too low, what happens by lunchtime?', hint: 'Too cheap means everyone wants one — and the shelves empty.' },
      { id: 'shifts', label: 'Shifts vs movements', summary: 'A shift moves the whole curve, for example when tastes, income or costs change; a price change only moves along the curve.', keywords: ['shift', 'curve', 'tastes', 'income', 'costs', 'move along'], ask: 'If everyone suddenly wants electric bikes, does the price change move the curve — or shift it?', hint: 'Something other than price changed. What happens to the whole curve?' },
      { id: 'real', label: 'Real markets', summary: 'The model explains real markets: ticket scalping, rent controls and food prices.', keywords: ['tickets', 'rent', 'scalping', 'real', 'example'], ask: 'Why do concert tickets sell out instantly and then appear for triple the price online?', hint: 'Think about a price set below what buyers would pay.' }
    ],
    misconceptions: [
      { id: 'price-demand-up', triggers: [['higher prices increase demand'], ['higher price', 'more demand'], ['higher price', 'more people'], ['expensive', 'more people want'], ['price rises', 'demand rises'], ['price goes up', 'demand goes up']], say: 'So a higher price makes more people want to buy? What about luxury brands — is that the same thing?', fix: "Normally a higher price means a lower quantity demanded. Luxury 'snob' effects are the rare exception, not the rule.", concept: 'demand' },
      { id: 'fair', triggers: [['equilibrium', 'fair'], ['fair price', 'equilibrium']], say: "Is the equilibrium price the 'fair' price? Who decides what's fair?", fix: 'Equilibrium just means supply equals demand — it says nothing about fairness.', concept: 'equilibrium' }
    ],
    quiz: [
      { q: 'The price of coffee rises. What usually happens to the quantity demanded?', choices: ['It rises', 'It falls', 'It stays the same', 'It becomes zero'], answer: 1, explain: 'Higher price, lower quantity demanded — the demand curve slopes down.', concept: 'demand' },
      { q: 'A new tax raises production costs. What happens to the supply curve?', choices: ['It shifts left', 'It shifts right', 'It moves along itself', 'It disappears'], answer: 0, explain: 'Higher costs mean less supplied at every price — the whole curve shifts left.', concept: 'shifts' },
      { q: 'A price set below equilibrium causes…', choices: ['A surplus', 'A shortage', 'Equilibrium', 'No change'], answer: 1, explain: 'At a low price buyers want more than sellers offer, so shelves empty.', concept: 'shortage' },
      { q: 'The price of handmade bracelets triples. Sellers will usually…', choices: ['Make fewer', 'Make more', 'Stop selling', 'Lower quality only'], answer: 1, explain: 'A higher price makes supplying more attractive, so quantity supplied rises.', concept: 'supply' },
      { q: 'At the equilibrium price…', choices: ['Everyone is happy with the price', 'Quantity supplied equals quantity demanded', 'There is a shortage', 'The government sets the price'], answer: 1, explain: 'Equilibrium is where supply meets demand and the market clears.', concept: 'equilibrium' },
      { q: 'Concert tickets sell out instantly, then appear online for triple the price. The original price was…', choices: ['Above equilibrium', 'Below equilibrium', 'Exactly at equilibrium', 'Set by scalpers'], answer: 1, explain: 'Priced below equilibrium, demand far exceeded supply — a shortage scalpers exploit.', concept: 'real' }
    ],
    stretch: 'A city caps rent below equilibrium. Who benefits in the short run — and what happens to the housing supply over ten years?'
  },
  {
    id: 'water-cycle',
    title: 'The Water Cycle',
    subject: 'Earth Science',
    tagline: 'The same water, travelling forever.',
    prompt: 'Teach Nova the water cycle. Where does a puddle go on a hot day, and is rainwater brand-new water?',
    concepts: [
      { id: 'evaporation', label: 'Evaporation', summary: "Heat from the Sun turns liquid water into invisible water vapor.", keywords: ['evaporation', 'evaporate', 'heat', 'sun', 'vapor', 'liquid'], ask: 'Where does the water in a puddle go on a hot day? Does it just vanish?', hint: 'Heat turns liquid water into something invisible in the air.' },
      { id: 'transpiration', label: 'Transpiration', summary: 'Plants release water vapor from their leaves.', keywords: ['transpiration', 'plants', 'leaves', 'release', 'vapor'], ask: 'Do plants add water to the air too? How?', hint: 'Plants breathe out water as well.' },
      { id: 'condensation', label: 'Condensation', summary: 'Water vapor cools and condenses into tiny droplets, forming clouds.', keywords: ['condensation', 'condense', 'cool', 'droplets', 'clouds'], ask: 'What are clouds actually made of? Smoke? Steam?', hint: 'Warm vapor rises, cools down, and changes back.' },
      { id: 'precipitation', label: 'Precipitation', summary: 'When droplets get heavy enough, they fall as rain, snow or hail.', keywords: ['precipitation', 'rain', 'snow', 'hail', 'fall', 'heavy'], ask: 'What makes a cloud finally let go of its water?', hint: 'Droplets join together until they are too heavy to float.' },
      { id: 'collection', label: 'Collection', summary: 'Water collects in rivers, lakes and oceans, and soaks into the ground as groundwater.', keywords: ['collect', 'rivers', 'lakes', 'groundwater', 'soak', 'ocean'], ask: 'After it rains, where does the water end up?', hint: 'Some flows away, some sinks down.' },
      { id: 'sundriven', label: 'The Sun drives it', summary: "The Sun's energy drives the whole cycle, and the water is the same water, reused forever.", keywords: ['sun', 'energy', 'drives', 'cycle', 'reused', 'same water'], ask: 'Is rainwater brand-new water? Where did it come from?', hint: 'The water in rain has been around for a very, very long time.' }
    ],
    misconceptions: [
      { id: 'new-water', triggers: [['rain is new water'], ['new water', 'rain'], ['brand new water'], ['water is created'], ['creates new water'], ['rain is new']], say: 'So rain is new water that never existed before? Then where does old water go?', fix: "Earth's water is recycled — the water you drink may once have been drunk by a dinosaur.", concept: 'sundriven' },
      { id: 'clouds-smoke', triggers: [['clouds are smoke'], ['clouds are steam'], ['cloud is smoke'], ['clouds made of smoke'], ['clouds are made of steam']], say: "Are clouds smoke? What's the difference between smoke and a cloud?", fix: 'Clouds are tiny liquid water droplets (or ice crystals), not smoke.', concept: 'condensation' },
      { id: 'disappears', triggers: [['gone forever'], ['water disappears forever'], ['disappears forever'], ['water vanishes'], ['water is destroyed']], say: 'When a puddle dries up, is the water gone forever?', fix: 'It evaporates into the air as invisible vapor — still water, just in another form.', concept: 'evaporation' }
    ],
    quiz: [
      { q: 'What provides the energy that drives the water cycle?', choices: ['The Moon', 'The Sun', 'The wind', "Earth's core"], answer: 1, explain: 'Solar heat evaporates water and powers the whole cycle.', concept: 'sundriven' },
      { q: 'Condensation is…', choices: ['Liquid turning into gas', 'Gas turning into liquid', 'Solid turning into liquid', 'Liquid turning into solid'], answer: 1, explain: 'Water vapor cools and condenses back into liquid droplets.', concept: 'condensation' },
      { q: 'Water that soaks into the ground is called…', choices: ['Runoff', 'Groundwater', 'Precipitation', 'Transpiration'], answer: 1, explain: 'It collects underground as groundwater.', concept: 'collection' },
      { q: 'Evaporation is…', choices: ['Gas turning into liquid', 'Liquid turning into gas', 'Rain falling', 'Water soaking into soil'], answer: 1, explain: 'Heat turns liquid water into invisible water vapor.', concept: 'evaporation' },
      { q: 'Transpiration is water vapor released by…', choices: ['Oceans', 'Plant leaves', 'Clouds', 'Rivers'], answer: 1, explain: 'Plants release water vapor from their leaves into the air.', concept: 'transpiration' },
      { q: 'Rain, snow and hail are all forms of…', choices: ['Condensation', 'Evaporation', 'Precipitation', 'Collection'], answer: 2, explain: 'When droplets grow heavy enough they fall as precipitation.', concept: 'precipitation' }
    ],
    stretch: 'If the Earth suddenly got much colder, how would the water cycle change?'
  },
  {
    id: 'internet',
    title: 'How the Internet Works',
    subject: 'Networks',
    tagline: 'No single machine — millions of conversations.',
    prompt: 'Teach Nova how the internet works. When you click a link, what actually travels, and how does it find its way?',
    concepts: [
      { id: 'packets', label: 'Messages travel as packets', summary: 'Messages are split into small packets that travel separately and are reassembled at the destination.', keywords: ['packets', 'split', 'small', 'reassembled', 'pieces'], ask: 'When you send a photo, does it travel as one big chunk — or in pieces?', hint: 'Big messages are chopped up before they travel.' },
      { id: 'ip', label: 'IP addresses', summary: 'Every device has an IP address, like a postal address for data.', keywords: ['ip address', 'address', 'unique', 'device', 'identify'], ask: 'How does a server know where to send the reply? How does it find your phone?', hint: 'Every device needs an address, like a house.' },
      { id: 'dns', label: 'DNS translates names', summary: 'DNS translates human names like example.com into IP addresses.', keywords: ['dns', 'domain', 'name', 'translate', 'look up'], ask: 'You type a website name, not numbers — who turns the name into an address?', hint: 'Names are for humans; computers need numbers. Something converts them.' },
      { id: 'routers', label: 'Routers forward packets', summary: 'Routers forward packets hop by hop toward their destination.', keywords: ['router', 'routers', 'forward', 'hop', 'path'], ask: 'Who decides which roads your packets take across the world?', hint: 'Packets pass through many middlemen on the way.' },
      { id: 'http', label: 'HTTP request and response', summary: 'HTTP is the set of rules browsers and servers use to ask for and send web pages.', keywords: ['http', 'request', 'response', 'browser', 'server', 'rules'], ask: 'When you click a link, what exactly does your browser ask the server for?', hint: 'The browser sends a request, the server sends back a response.' },
      { id: 'clientserver', label: 'Clients ask, servers answer', summary: 'Your device, the client, asks; a server answers. The web is millions of such conversations.', keywords: ['client', 'server', 'ask', 'answer', 'request'], ask: 'Is the internet one giant computer, or something else?', hint: 'Think about who asks and who answers.' }
    ],
    misconceptions: [
      { id: 'one-computer', triggers: [['one big computer'], ['giant computer'], ['single computer'], ['one huge computer'], ['one giant computer'], ['single machine'], ['one single computer']], say: 'So the internet is one huge computer somewhere? Then what happens if it breaks?', fix: 'The internet is a network of millions of computers — there is no single machine to break.', concept: 'clientserver' },
      { id: 'wifi-internet', triggers: [['wifi is the internet'], ['wi fi is the internet'], ['wifi is internet'], ['wi fi is internet']], say: 'If Wi-Fi is the internet, why can you have Wi-Fi with no internet connection?', fix: 'Wi-Fi is just the wireless link to your router. The internet is the global network beyond it.', concept: 'routers' },
      { id: 'dns-stores', triggers: [['dns stores'], ['dns store'], ['dns holds the websites'], ['dns contains the websites'], ['dns hosts'], ['dns stores all']], say: 'Does DNS store the actual websites? Then what do servers do?', fix: 'DNS is only a phone book — it maps names to addresses. Servers store the actual pages.', concept: 'dns' }
    ],
    quiz: [
      { q: 'What does DNS do?', choices: ['Stores websites', 'Translates names into IP addresses', 'Speeds up Wi-Fi', 'Encrypts your data'], answer: 1, explain: 'DNS is the internet’s phone book: names in, IP addresses out.', concept: 'dns' },
      { q: 'A message sent over the internet is split into…', choices: ['Packets', 'Bytes only', 'Cables', 'Signals'], answer: 0, explain: 'Data travels as packets, which are reassembled at the destination.', concept: 'packets' },
      { q: 'Your laptop asks a server for a page. Your laptop is the…', choices: ['Server', 'Router', 'Client', 'DNS'], answer: 2, explain: 'The client asks; the server answers.', concept: 'clientserver' },
      { q: 'An IP address is like…', choices: ['A password', 'A postal address for a device', 'A website name', 'A cable'], answer: 1, explain: 'It identifies where data should be delivered.', concept: 'ip' },
      { q: 'What do routers do with packets?', choices: ['Store websites', 'Forward them hop by hop toward their destination', 'Translate names', 'Encrypt them'], answer: 1, explain: 'Routers pass packets along the path to their destination.', concept: 'routers' },
      { q: 'When you click a link, your browser sends the server a…', choices: ['Packet storm', 'HTTP request', 'DNS record', 'IP address'], answer: 1, explain: 'HTTP is the request-and-response language of browsers and servers.', concept: 'http' }
    ],
    stretch: 'If one undersea cable is cut, does the internet break? Why can your message still arrive?'
  }
];

return { TOPICS };
});
