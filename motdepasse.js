// Force d'un mot de passe : on compte combien d'essais il faut pour le trouver.

// Les plus utilises (en France et dans le monde)
const COURANTS = "123456 123456789 azerty azertyuiop qwerty password motdepasse 12345678 loulou 000000 111111 123123 1234567 1234567890 doudou marseille chouchou soleil bonjour jetaime coucou admin iloveyou nicolas camille chocolat princesse julien thomas alexandre football dragon monkey letmein welcome abc123 abcdef secret master superman batman pokemon naruto minecraft fortnite psg olympique paris lyon france bienvenue changeme root toor test invite p@ssw0rd passw0rd qwertyuiop 654321 666666 sunshine shadow".split(" ");
// Mots simples que les pirates essaient en premier
const MOTS = "amour maison chat chien soleil lune ete hiver printemps automne voiture famille maman papa bebe noel vacances ecole musique danse foot rugby tennis basket equipe avignon toulon nice bordeaux toulouse maroc algerie tunisie amine karim lucas hugo lea emma manon sarah theo enzo nathan pierre marie antoine maxime quentin ordinateur internet facebook google instagram snapchat tiktok netflix amazon cyber hacker pirate linux windows python golang janvier fevrier mars avril juin juillet aout septembre octobre novembre decembre love baby angel star king queen house summer winter tiger eagle money happy lucky prince".split(" ");
const CLAVIER = ["azertyuiop", "qsdfghjklm", "wxcvbn", "qwertyuiop", "asdfghjkl", "zxcvbnm", "abcdefghijklmnopqrstuvwxyz", "01234567890"];

// a -> @, e -> 3... les pirates connaissent ces astuces
const sansAstuce = (m) => m.toLowerCase().replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!]/g, "i").replace(/0/g, "o").replace(/[$5]/g, "s").replace(/7/g, "t");

