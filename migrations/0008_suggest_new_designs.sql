-- New shops in these categories start on the design made for them. Shops that exist keep the one they chose.
update categories set suggested_template = 'glow' where key = 'beauty';
update categories set suggested_template = 'lounge' where key = 'home';
update categories set suggested_template = 'gallery' where key = 'crafts';
