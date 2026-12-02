export const products = [
  ['afterhours','After Hours','Lips','Mulled Cherry','Deep blue-red','Soft matte',2400,'#8f303e','A dark cherry lip with a blurred velvet finish.'],
  ['bare-ritual','Bare Ritual','Lips','Rosewood','Warm rose-brown','Satin',2400,'#a45d58','A warm rose-brown lip with a soft sheen.'],
  ['heatwave','Heatwave','Lips','Burnt Sienna','Red terracotta','Soft matte',2400,'#b74d39','Red clay tones with a softly diffused edge.'],
  ['plum-noir','Plum Noir','Lips','Black Fig','Deep cool plum','Satin',2400,'#673146','A rich fig lip with a polished sheen.'],
  ['sun-flush','Sun Flush','Cheeks','Copper Rose','Warm copper-pink','Cream',2850,'#b26351','A cream blush in a warm copper-rose tone.'],
  ['soft-focus','Soft Focus','Face','Candlelight','Champagne bronze','Luminous',3200,'#bf9269','A champagne bronze highlighter for the high points of the face.'],
  ['dune-quad','Dune Quartet','Eyes','Burnished Earth','Four warm tones','Matte & shimmer',4200,'#a97955','Four pressed shadows in sand, cinnamon, antique gold and espresso.'],
  ['dusk-mascara','Dusk Lash','Eyes','Soft Obsidian','Soft black','Mascara',2900,'#292220','An inky black mascara with a narrow brush designed to reach the shorter lashes.'],
  ['veil-oil','Veil Cleansing Oil','Skincare','100 mL','Step 1 · Cleanse','Oil cleanser',3800,'#a26a33','An oil cleanser for the first step of an evening routine. Massage onto dry skin, then rinse with water.'],
  ['amber-serum','Amber Dew Serum','Skincare','30 mL','Step 2 · Hydrate','Facial serum',5600,'#ac7245','A lightweight facial serum to layer before moisturizer.'],
  ['dune-cream','Dune Barrier Cream','Skincare','50 mL','Step 3 · Moisturize','Face cream',6200,'#dac2a6','A rich face cream for the final step of your evening routine.'],
  ['evening-duo','Evening Ritual Duo','Sets','2 full-size products','Serum + cream','Skincare set',9600,'#aa8062','Amber Dew Serum and Dune Barrier Cream together in a two-step evening routine.']
];
export const seed = rows => 'INSERT OR IGNORE INTO products VALUES ' + rows.map(()=>'(?,?,?,?,?,?,?,?,?)').join(',');
