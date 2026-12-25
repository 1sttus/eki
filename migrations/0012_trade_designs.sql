-- Each kind of shop is offered the design made for it. Shops that are already set up keep the one they chose.
update public.categories c set suggested_template = v.template
from (values ('fashion', 'runway'), ('food', 'grill'), ('bakery', 'oven'), ('groceries', 'harvest'), ('electronics', 'signal'),
             ('health', 'remedy'), ('crafts', 'locket'), ('general', 'depot')) as v (key, template)
where c.key = v.key;
