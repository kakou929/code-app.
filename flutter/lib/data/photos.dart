// Photos livrées avec l'appli (assets/photos), rangées par code de question ou de leçon.
// Une image ajoutée dans l'espace admin passe avant celle-ci.

const photosQuestions = <String, String>{
  'ci02': 'assets/photos/ci02.jpg', // intersection sans panneau ni feu
  'ci05': 'assets/photos/ci05.jpg', // feu qui passe au jaune
  'ci06': 'assets/photos/ci06.jpg', // agent qui règle la circulation, feu vert
  'ci07': 'assets/photos/ci07.jpg', // avant de dépasser
  'co03': 'assets/photos/co03.jpg', // fatigue au volant
  'us19': 'assets/photos/us19.jpg', // taxi devant moi
};

const photosLecons = <String, String>{
  'cond-permis': 'assets/photos/cond-permis.jpg', // les types de véhicules
  'cond-obtenir': 'assets/photos/cond-obtenir.jpg', // formation en auto-école
  'cond-papiers': 'assets/photos/cond-papiers.jpg', // contrôle des papiers
  'cond-etat': 'assets/photos/co03.jpg', // fatigue au volant
  'dep-regles': 'assets/photos/dep-regles.jpg', // dépasser
  'pri-droite': 'assets/photos/ci02.jpg', // intersection sans panneau
  'sig-feux': 'assets/photos/ci06.jpg', // feux et agent
  'pra-regarder': 'assets/photos/pra-regarder.jpg', // conducteur attentif
  'pra-ville': 'assets/photos/us19.jpg', // circulation en ville, taxi et moto
};
