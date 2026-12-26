# Travailler sur TchouTchou

Les consignes communes à tous les assistants sont dans `AGENTS.md` :

@AGENTS.md

Ce fichier porte les leçons datées. Chacune vient d'un raté réel.

## 1. Un test qui ne peut pas échouer ne prouve rien

Avant de croire un test, retirer le correctif et le regarder échouer.

## 2. Une image 3D ne se vérifie pas en lisant le canevas

Le 26/12, le premier test du mode casque relisait les pixels du canevas WebGL
par `drawImage` : il lisait du vide, parce que le tampon est effacé après
chaque image. Le test est passé à une vraie capture d'écran, et a aussitôt
trouvé deux défauts réels : l'image ne remplissait pas l'écran, et les deux
yeux convergeaient à 1 cm. Pour juger ce qui est peint en 3D : une capture.

## 3. Un champ contrôlé ne doit pas refuser une saisie en cours

Le 26/12, le champ « place libre au sol » rejetait toute valeur sous 30 cm,
donc le « 2 » de « 200 » : on ne pouvait rien y taper. Les tests remplissaient
la caisse mais jamais ce champ. Un champ garde le texte tapé ; c'est la valeur
retenue qui se valide. Et un test de saisie tape touche par touche
(`pressSequentially`), pas d'un bloc.

## 4. Ce qui n'a pas été essayé sur un vrai appareil se dit

La vue dans la pièce (WebXR sur Android, AR Quick Look sur iPhone) ne tourne
pas dans le navigateur de test. Tant qu'elle n'a pas été essayée sur un
téléphone, le README et les PR le disent.
