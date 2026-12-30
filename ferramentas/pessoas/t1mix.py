def par(n,w): return {n%'l':w,n%'r':w}
MIX={'macrodetails/african-male-young':.55,'macrodetails/caucasian-male-young':.45,
 'macrodetails/universal-male-young-maxmuscle-averageweight':.3,'macrodetails/universal-male-young-averagemuscle-averageweight':.7,
 'macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions':.6,
 'head/head-fat-decr':.25,'mouth/mouth-angles-up':.35,'eyebrows/eyebrows-trans-down':.2,'chin/chin-width-incr':.25,'mouth/mouth-scale-horiz-incr':.2,'nose/nose-width3-incr':.25}
for n,w in [('cheek/%s-cheek-bones-incr',.35),('eyes/%s-eye-scale-incr',.25)]: MIX.update(par(n,w))
