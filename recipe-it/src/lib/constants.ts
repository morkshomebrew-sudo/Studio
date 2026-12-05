export const TEMPLATES = {
  classic:  { name: 'Classic',     icon: '◫', desc: 'Title + image, two-column layout' },
  hero:     { name: 'Hero Image',  icon: '⬛', desc: 'Full-width hero photo' },
  sidebar:  { name: 'Sidebar',     icon: '▥', desc: 'Image column on the left' },
  noimage:  { name: 'No Image',    icon: '▤', desc: 'Clean text-only layout' },
  magazine: { name: 'Magazine',    icon: '◩', desc: 'Editorial spread style' },
  card:     { name: 'Recipe Card', icon: '▣', desc: 'Compact card format' },
} as const

export type TemplateId = keyof typeof TEMPLATES

export const PAGE_SIZES = [
  { id: 'letter',     name: 'US Letter',   w: 816,  h: 1056 },
  { id: 'a4',         name: 'A4',          w: 794,  h: 1123 },
  { id: 'halfletter', name: 'Half Letter', w: 612,  h: 816  },
  { id: 'a5',         name: 'A5',          w: 559,  h: 794  },
  { id: 'square',     name: 'Square 8×8',  w: 768,  h: 768  },
  { id: 'card',       name: 'Recipe Card', w: 576,  h: 384  },
] as const

export const ACCENT_COLORS = [
  '#c17b3f', '#a05c4a', '#4a7c59',
  '#3a5c7a', '#7a3a5c', '#5c6b3a',
]

export const DEMO_MARKDOWN = `# Grandma's Chili
![Chili](https://images.unsplash.com/photo-1613844237701-8f3664fc2eff?w=800)

A hearty, warming chili passed down through three generations.

## Ingredients
- 1 lb ground beef
- 2 cans kidney beans
- 1 large onion, diced
- 3 cloves garlic, minced
- 1 can crushed tomatoes
- 2 tbsp chili powder
- 1 tsp cumin
- Salt and pepper to taste

## Instructions
1. Brown the ground beef in a large pot over medium heat.
2. Add diced onion and garlic, cook until softened.
3. Stir in chili powder and cumin, toast for 1 minute.
4. Add crushed tomatoes and beans, stir to combine.
5. Simmer on low heat for 45 minutes, stirring occasionally.
6. Season with salt and pepper. Serve hot with cornbread.

## Notes
Best made a day ahead — flavors deepen overnight.

# Lemon Bars
![Lemon Bars](https://images.unsplash.com/photo-1627834377411-8da5f4f09de8?w=800)

Bright, tangy, and buttery. Perfect for spring gatherings.

## Ingredients
- 1 cup all-purpose flour
- ¼ cup powdered sugar
- ½ cup butter, softened
- 2 eggs
- 1 cup granulated sugar
- 3 tbsp fresh lemon juice
- Zest of 1 lemon
- Powdered sugar for dusting

## Instructions
1. Preheat oven to 350°F. Grease an 8×8 pan.
2. Mix flour, powdered sugar, and butter into a crumbly dough.
3. Press crust evenly into pan. Bake 15 minutes.
4. Whisk eggs, sugar, lemon juice, zest, and 2 tbsp flour.
5. Pour filling over hot crust. Return to oven.
6. Bake 20–25 minutes until set and lightly golden.
7. Cool completely. Dust with powdered sugar and slice.

## Notes
Use fresh lemon juice only — bottled won't give the same brightness.

# Classic Chocolate Chip Cookies

The benchmark cookie. Crispy edges, chewy center.

## Ingredients
- 2¼ cups all-purpose flour
- 1 tsp baking soda
- 1 tsp salt
- 1 cup butter, softened
- ¾ cup granulated sugar
- ¾ cup packed brown sugar
- 2 large eggs
- 2 tsp vanilla extract
- 2 cups chocolate chips

## Instructions
1. Preheat oven to 375°F. Line baking sheets with parchment.
2. Beat butter and both sugars until light and fluffy.
3. Add eggs one at a time, then vanilla. Mix well.
4. Whisk flour, baking soda, and salt; blend into butter mixture.
5. Stir in chocolate chips.
6. Drop rounded tablespoons onto sheets 2 inches apart.
7. Bake 9–11 minutes until golden. Cool 5 minutes on pan.

## Notes
Chill the dough overnight for deeper, more complex flavor.
`
