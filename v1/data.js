/* FichaSpa v1 — catálogo y definiciones de formularios (configurables) */
"use strict";

const CATALOGO_BASE = [
  // [categoría, nombre, requiere consentimiento completo (riesgos propios)]
  ["Faciales","Microneedling (Dermapen)",true],
  ["Faciales","Fibroblast (Plasma Pen)",true],
  ["Faciales","Bioestimuladores",true],
  ["Faciales","HIFU (Ultrasonido Alta Intensidad Focalizado)",true],
  ["Faciales","Morpheus (Retensado cutáneo)",true],
  ["Faciales","PRP (Plasma Rico en Plaquetas)",true],
  ["Faciales","BB Glow",true],
  ["Faciales","Dermaplaning",false],
  ["Faciales","Faciales (Antiedad, Antiacné, Limpieza Profunda)",false],
  ["Faciales","Botox",true],
  ["Faciales","Rinomodelación",true],
  ["Faciales","Rellenos faciales (Labios, Mentón)",true],
  ["Corporales","Control de peso",false],
  ["Corporales","Planes de entrenamiento",false],
  ["Corporales","Masajes (Relajantes, Piedras Calientes, Descontracturantes)",false],
  ["Corporales","Cavitación",false],
  ["Corporales","Radiofrecuencia (Facial y Corporal)",false],
  ["Corporales","Vacuum",false],
  ["Corporales","Lipoláser",true],
  ["Corporales","Peptonas",true],
  ["Corporales","Mesoterapia",true],
  ["Corporales","Electroterapia",false],
  ["Corporales","Depilación láser",true],
  ["Corporales","Depilación con cera",false],
  ["Corporales","Mini lipoambulatoria",true],
  ["Estética","Pestañas (Extensiones, Lashlifting)",false],
  ["Estética","Microblading (Cejas, Ojos, Labios, Barba, Capilar)",true],
  ["Estética","Uñas esculturales, Gel",false],
  ["Estética","Pedicure",false],
  ["Estética","Diseño de cejas (HD), Pigmento y Laminado",false],
  ["Estética","Tintes, Mechas, Alaciados",false],
  ["Estética","Maquillaje profesional",false]
];
const CATEGORIAS = ["Faciales","Corporales","Estética"];

/* Riesgos — textual del PDF "Consentimiento Informado para Tratamientos Estéticos" (v1.1) */
const RIESGOS_COMPLETO =
"Comunes y transitorias (suelen desaparecer en días o pocas semanas): dolor, sensibilidad o sensación de tirantez en el punto de inyección; enrojecimiento (eritema), hinchazón (edema) e inflamación en el área tratada; hematomas (moratones) y equimosis; picazón (prurito) o sensibilidad.\n\n" +
"Poco comunes y/o tardías: reactivación de herpes simple (en caso de tratamiento labial); asimetría o resultados insatisfactorios que requieran un retoque (posiblemente con coste adicional); nódulos o induraciones palpables (pequeños bultos) que pueden requerir masaje o tratamiento con hialuronidasa; reacciones de hipersensibilidad o alérgicas (urticaria, edema de Quincke) que en raras ocasiones pueden ser graves; granulomas o reacciones inflamatorias tardías.\n\n" +
"Complicaciones graves (extremadamente raras, pero posibles): infección localizada que puede requerir tratamiento médico o drenaje; necrosis cutánea por compresión o inyección accidental en un vaso sanguíneo, que puede causar daño tisular permanente; oclusión vascular y, en casos excepcionales, ceguera (especialmente en procedimientos cercanos al área de los ojos, como la nariz), requiriendo atención médica urgente e inyección de hialuronidasa.\n\n" +
"He comprendido la importancia de notificar inmediatamente cualquier signo de complicación grave (dolor intenso, palidez o coloración extraña en el área, visión borrosa o dolor de cabeza severo).";
/* Consentimiento básico: listas de casillas de la sección III del PDF */
const EFECTOS_TEMP = ["Enrojecimiento","Inflamación","Hematomas","Sensibilidad en la zona","Pequeñas irregularidades","Molestias locales","Reacción alérgica","Otro"];
const RIESGOS_EXC = ["Infección","Reacciones adversas","Migración del producto","Necrosis","Cicatrización anormal","Resultados no deseados","Otro"];

/* Textos de la v1 (genéricos). Se conservan solo para mostrar consentimientos ya firmados con ellos. */
const LEGADO = {
  riesgosCompleto: "Efectos secundarios temporales: enrojecimiento, inflamación, hematomas, sensibilidad, ardor o molestia en la zona tratada, que suelen remitir en días.\nRiesgos excepcionales: infección, reacción alérgica, cambios de pigmentación, asimetrías, nódulos, necrosis, migración del producto o resultados distintos a los esperados.",
  riesgosBasico: "Efectos secundarios temporales posibles: enrojecimiento, sensibilidad o irritación leve en la zona tratada. Riesgos excepcionales: reacción alérgica a productos.",
  declaracion: "Declaro que he sido informado(a) de manera clara sobre el tratamiento, sus objetivos, el número de sesiones estimadas, los productos y la técnica a utilizar. He informado con veracidad mis antecedentes de salud. Entiendo los efectos secundarios temporales y los riesgos excepcionales, y que el resultado no se garantiza, ya que depende de factores individuales. Me comprometo a seguir los cuidados post-tratamiento indicados. He tenido oportunidad de hacer preguntas y han sido respondidas.",
  autorizacion: {clinica: "Autorizo fotos solo para documentación clínica", redes: "Autorizo fotos para documentación clínica y promoción en redes (sin mostrar mi rostro completo salvo acuerdo)", no: "No autorizo el uso de imágenes"},
  post: {"Evitar exposición solar": ["sol"], "Usar FPS 50+": ["fps"], "No frotar ni manipular la zona": ["frotar"], "Mantener hidratación": ["hidratacion"],
    "No alcohol ni tabaco (48 h)": ["alcohol", "48"], "No ejercicio intenso ni sauna (48 h)": ["ejercicio", "48"]}
};

/* Tipos de campo: text, tel, email, date, number, textarea, select, radio, multi (casillas + especificar) */
const PACIENTE_F = [
  {k:"nombre",l:"Nombre completo",t:"text",req:true},
  {k:"nacimiento",l:"Fecha de nacimiento",t:"date"},
  {k:"genero",l:"Género",t:"radio",o:["Femenino","Masculino","Otro"]},
  {k:"ocupacion",l:"Ocupación",t:"text"},
  {k:"telefono",l:"Teléfono",t:"tel"},
  {k:"correo",l:"Correo electrónico",t:"email"},
  {k:"direccion",l:"Dirección",t:"text"},
  {k:"emergenciaNombre",l:"Contacto de emergencia (nombre)",t:"text"},
  {k:"emergenciaTel",l:"Contacto de emergencia (teléfono)",t:"tel"},
  {k:"medico",l:"Médico de cabecera (opcional)",t:"text"}
];

const HISTORIAL_F = [
  {k:"condiciones",l:"Enfermedades o condiciones preexistentes",t:"multi",
    o:["Ninguna","Diabetes","Hipertensión","Cardiopatías","Enfermedades Autoinmunes","Epilepsia","Enfermedades Renales","Cáncer","Enfermedades Dermatológicas","Otros"],
    esp:"Especificar"},
  {k:"alergias",l:"Alergias",t:"multi",o:["Ninguna","Medicamentos","Alimentos","Materiales (látex, anestésicos, etc.)"],esp:"Especificar"},
  {k:"quirurgicos",l:"Antecedentes quirúrgicos",t:"multi",o:["Ninguno","Faciales","Corporales","Implantes","Liposucción","Rinoplastia"],esp:"Especificar procedimientos y fechas"},
  {k:"esteticosPrevios",l:"Tratamientos estéticos previos",t:"multi",o:["Ninguno","Botox","Ácido Hialurónico","Hilos Tensores","PRP","Peelings","Láser"],esp:"Especificar tratamientos y fechas"},
  {k:"medicacion",l:"Medicación actual",t:"multi",o:["Ninguna","Antibióticos","Anticoagulantes","Corticoides","Antihistamínicos","Isotretinoína"],esp:"Especificar fármacos y dosis"},
  {k:"sustancias",l:"Consumo de sustancias",t:"multi",o:["Ninguno","Tabaco","Alcohol","Drogas recreativas","Suplementos"]},
  {k:"estres",l:"Estado emocional y estrés",t:"radio",o:["Bajo","Moderado","Alto"]},
  {k:"hidratacion",l:"Hidratación diaria",t:"radio",o:["Menos de 1 L","1–2 L","Más de 2 L"]},
  {k:"notas",l:"Notas adicionales",t:"textarea"}
];

const ZONAS = ["Frente","Pómulos","Nariz","Labios","Mentón","Cuello"];
const ZONA_PROB = ["Grasa","Deshidratada","Manchas","Cicatrices","Flacidez"];
const EVAL_F = [
  {k:"tipoPiel",l:"Tipo de piel",t:"radio",o:["Normal","Seca","Grasa","Mixta","Sensible"]},
  {k:"fototipo",l:"Fototipo Fitzpatrick",t:"radio",o:["I","II","III","IV","V","VI"]},
  {k:"caracteristicas",l:"Características",t:"multi",o:["Deshidratada","Flácida","Rosácea","Manchas","Piel engrosada","Arrugas finas","Arrugas profundas","Poros dilatados","Piel sensible","Cicatrices de acné"]},
  {k:"problemas",l:"Problemas estéticos reportados",t:"multi",o:["Envejecimiento","Deshidratación","Pigmentación","Acné","Pérdida de volumen","Flacidez","Ojeras","Otro"],esp:"Otro (especificar)"},
  {k:"zonas",l:"Evaluación por zona",t:"zonas"},
  {k:"diagnostico",l:"Diagnóstico estético inicial",t:"textarea"},
  {k:"observaciones",l:"Observaciones",t:"textarea"}
];

/* Cuidados post-tratamiento — sección IV del PDF. {n} = tiempo que se llena por procedimiento. */
const POST_OPC = [
  {k:"sol",l:"Evitar exposición solar por {n} días"},
  {k:"fps",l:"Aplicar protector solar con FPS 50+ diariamente"},
  {k:"frotar",l:"No tocar ni frotar la zona tratada durante {n} horas"},
  {k:"hidratacion",l:"Mantener una hidratación adecuada"},
  {k:"alcohol",l:"No consumir alcohol ni tabaco en las siguientes {n} horas"},
  {k:"ejercicio",l:"Evitar ejercicio intenso y saunas en las próximas {n} horas"}
];

const VISITA_F = [
  {k:"fecha",l:"Fecha",t:"date",req:true},
  {k:"profesional",l:"Profesional responsable",t:"profesional"},
  {k:"zona",l:"Zona a tratar",t:"text"},
  {k:"motivo",l:"Motivo de consulta",t:"textarea"},
  {k:"objetivos",l:"Objetivo del tratamiento",t:"multi",o:["Hidratación","Rejuvenecimiento","Corrección de arrugas","Tensado cutáneo","Reducción de manchas","Control de acné","Volumen","Reducción de arrugas","Bioestimulación","Corrección de asimetrías","Otro"],esp:"Otro (especificar)"},
  {k:"tratamiento",l:"Tratamiento realizado (descripción)",t:"textarea"},
  {k:"productos",l:"Materiales y productos usados (marca, concentración y cantidad)",t:"textarea"},
  {k:"tecnica",l:"Técnica empleada",t:"textarea"},
  {k:"duracion",l:"Duración aproximada (min)",t:"number"},
  {k:"sesionNum",l:"Sesión número",t:"number"},
  {k:"sesionesTotal",l:"Sesiones estimadas / programadas",t:"number"},
  {k:"contraindicaciones",l:"Contraindicaciones identificadas",t:"multi",o:["Ninguna","Alergias","Infección activa","Uso de anticoagulantes","Otras"],esp:"Especificar"}
];
const SEGUIMIENTO_F = [
  {k:"obs1",l:"Observaciones 1ª sesión",t:"textarea"},
  {k:"obs2",l:"Observaciones 2ª sesión",t:"textarea"},
  {k:"obsFinal",l:"Observaciones sesión final",t:"textarea"},
  {k:"resultados",l:"Evaluación de resultados",t:"textarea"},
  {k:"post",l:"Indicaciones post-tratamiento",t:"post",esp:"Otras indicaciones"},
  {k:"seguimientoDias",l:"Realizar seguimiento en consulta en (días)",t:"number"},
  {k:"proximaCita",l:"Próxima cita",t:"date"}
];

const CONTRA_CONSENT = ["Diabetes no controlada","Enfermedades autoinmunes","Hipertensión no controlada","Alergias severas","Infecciones activas en la piel","Enfermedades del tejido conectivo","Uso de anticoagulantes","Embarazo o lactancia","Cirugías recientes en la zona"];

/* Sección VI del PDF — texto exacto */
const AUTORIZACION = [
  {v:"clinica",l:"Autorizo el uso de mis fotografías para fines de documentación clínica."},
  {v:"redes",l:"Autorizo el uso de mis fotografías para promoción y publicidad en redes sociales."},
  {v:"no",l:"No autorizo el uso de mis imágenes."}
];
const AUT_TXT = {clinica:"Solo clínica",redes:"Clínica y redes",no:"No autoriza"};

/* Sección V del PDF — texto exacto */
const DECLARACION =
"Declaro que he sido informado(a) de manera clara y comprensible sobre el tratamiento estético que se me realizará, incluyendo: la naturaleza y objetivos del procedimiento; los posibles efectos secundarios, riesgos y complicaciones; las recomendaciones post-tratamiento; las alternativas disponibles y los resultados esperados. " +
"Entiendo que los resultados pueden variar de acuerdo con factores individuales y que no se garantiza un resultado específico. Asimismo, asumo la responsabilidad del cumplimiento de las indicaciones post-tratamiento. " +
"Doy mi consentimiento voluntario para la realización del procedimiento y libero de cualquier responsabilidad legal al profesional y al centro estético por complicaciones derivadas de factores externos o incumplimiento de cuidados post-tratamiento.";

const TITULO_CONSENT = "Consentimiento Informado para Tratamientos Estéticos";
