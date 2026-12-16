/* ======================================================================
   El diseño de los correos (aprobado por el usuario el 7/10/2026)
   ======================================================================
   Los usan la función `avisar` (al momento) y el trabajo de los
   resúmenes (supabase/avisos/resumen.mjs). Tablas y estilos en línea: es
   lo único que respetan Gmail, Outlook y el celular. Todo lo que viene de
   la base pasa por esc(): un nombre o un comentario no pueden ser código
   en el correo de nadie.
   ====================================================================== */
export const APP = "https://team-latam.github.io/registro-acciones/";
const C = { petroleo:"#0d3b3e", celeste:"#4fc7e0", celesteOsc:"#1a9fb8", fondo:"#f4f8f8", texto:"#0d2a2c", gris:"#4f6c6e", borde:"#e1edee", suave:"#eef6f6" };
const FUENTE = "Montserrat, 'Segoe UI', Arial, sans-serif";
const ICONOS = { visita:"🧳", curso:"📘", seminario:"🎤", congreso:"🏛️", virtual:"💻", rutina:"📝", otro:"✨" };
const COLORES = ["#1a9fb8", "#2563eb", "#16a34a", "#9333ea", "#ea580c", "#0d3b3e"];
export const ZONA = "America/Argentina/Buenos_Aires";

/* ---------- Idiomas (decisión del usuario del 7/10/2026) ----------
   Cada correo sale en el idioma que la persona eligió en la app
   (emailLang en sus preferencias; 17-avisos-por-correo.sql), con las
   mismas palabras que usa la app en ese idioma, y el hebreo de derecha a
   izquierda. Las fechas, en su idioma y en SU hora (emailTz). */
export const IDIOMAS = ["es", "en", "pt", "he"];
export const idioma = l => IDIOMAS.includes(l) ? l : "es";
const LOCALE = { es:"es-AR", en:"en-GB", pt:"pt-BR", he:"he-IL" };
// Una zona que no existe (un dato viejo, una mano) no rompe el correo: va la de Argentina.
export const zonaValida = z => { try{ new Intl.DateTimeFormat("en", { timeZone: z }); return !!z; }catch(e){ return false; } };
const conVars = (s, v = {}) => String(s).replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
const TX = {
  es: { marca:"Toldot", desc:"Registro de Acciones", prefs:"Para cambiar qué te llega y cuándo: <b>Mis preferencias → Notificaciones</b>.",
    pedAsunto:"Nuevo pedido de acceso: {q}", pedTexto:"{q} ({c}) pidió entrar a Toldot.\n\nMientras no lo apruebes, no ve nada de Toldot. Para aprobarlo o rechazarlo: entrá a la app → Administración → Solicitudes.",
    pedPre:"{q} pidió entrar al Registro.", pedEtiqueta:"Pedido de acceso", pedTitulo:"Alguien quiere sumarse al Registro",
    pedParrafo:"Mientras no lo apruebes, no ve nada del Registro. Podés aprobarlo, con el rol que corresponda, o rechazarlo.",
    pedBoton:"Revisar el pedido", pedDonde:"En la app: Administración → Solicitudes.", pedPie:"Te llega porque sos administrador del Registro.",
    avComento:"{a} comentó en tu posteo", avNombro:"{a} te nombró en {d}", unComentario:"un comentario", unPosteo:"un posteo",
    avAsuntoResp:"{a} comentó en «{t}»", avAsuntoMenc:"{a} te mencionó en «{t}»", avEtqResp:"Respuesta a tu posteo", avEtqMenc:"Te mencionaron",
    en:"en", avBoton:"Ver y responder", avPieResp:"Te llega porque alguien comentó en un posteo tuyo.", avPieMenc:"Te llega porque alguien te mencionó con @.",
    prAsunto:"Así se ven los avisos del Registro", prTexto:"Hola{n}: este es un correo de prueba. Los avisos te van a llegar así.",
    prPre:"Correo de prueba: así te van a llegar los avisos.", prEtiqueta:"Correo de prueba", prTitulo:"Hola{n}, así te llegan los avisos",
    prParrafo:"Si estás leyendo esto, los avisos por correo del Registro te llegan bien. Revisá que no haya ido a Spam; si fue, marcalo como «No es spam» y los próximos van a llegar a la bandeja de entrada.",
    abrir:"Abrir el Registro", prPie:"Te llega porque lo pediste desde Mis preferencias.",
    accAsunto:"Ya podés entrar a Toldot", accTexto:"Hola{n}: te aprobaron el acceso a Toldot. Ya podés entrar con tu cuenta de Google.",
    accPre:"Te aprobaron el acceso: ya podés entrar.", accEtiqueta:"Acceso aprobado", accTitulo:"Hola{n}, ya podés entrar",
    accParrafo:"Un administrador aprobó tu pedido. Entrá con la misma cuenta de Google con la que lo pediste: la primera vez te mostramos un recorrido corto.",
    accBoton:"Entrar a Toldot", accPie:"Te llega porque pediste entrar a Toldot.",
    brAsunto:"Te damos la bienvenida a Brújula", brTexto:"Hola{n}: ya tienes acceso a las carpetas de Brújula.", brPre:"Ya tienes acceso a las carpetas de Brújula.", brEtiqueta:"Brújula", brTitulo:"Hola{n}, te damos la bienvenida", brParrafo:"Ya tienes acceso a las carpetas de Brújula, con material para tu día a día. Si falta algo, escríbenos.", brBoton:"Abrir Brújula", brPie:"Te llega porque te dieron acceso a Brújula.",
    bpAsunto1:"Hay 1 persona esperando acceso a Brújula", bpAsuntoN:"Hay {n} personas esperando acceso a Brújula", bpPre:"Cargadas en una planilla, todavía sin acceso.", bpEtiqueta:"Brújula", bpTitulo1:"1 persona espera acceso", bpTituloN:"{n} personas esperan acceso", bpMas:"y {n} más", bpBoton:"Abrir Toldot", bpPie:"Te llega porque prendiste este aviso en Administración › Correos.",
    mencion:["mención","menciones"], respuesta:["respuesta","respuestas"], nueva:["actividad nueva","actividades nuevas"], proximo:["evento próximo","eventos próximos"],
    reTituloSem:"Lo que pasó del {a} al {b}", reTituloDia:"Lo que pasó desde ayer", reSem:"Tu resumen de la semana", reDia:"Tu resumen del día",
    reMenc:"Te mencionaron", reResp:"Respuestas a tus posteos", reNuevo:"Nuevo en el Registro", reProx:"Empiezan pronto",
    yMas:"y {n} más", respEn:"{n} {r} en «{t}»", rango:"{a} al {b}", rePieSem:"Te llega porque elegiste un resumen semanal. Si no pasó nada, no llega.", rePieDia:"Te llega porque elegiste un resumen diario. Si no pasó nada, no llega.",
    gasAsunto:"{a} observó un gasto tuyo: «{c}»", gasEtiqueta:"Gasto observado", gasTitulo:"{a} te pide corregir un gasto", gasDice:"Lo que hay que corregir", gasBoton:"Ver el gasto",
    gasPie:"Te llega porque un administrador observó un gasto tuyo.", gasRutina:"Rutina de {m}", gasSinConcepto:"un gasto sin concepto",
    renAsunto:"{a} mandó una rendición para revisar: «{c}»", renEtiqueta:"Rendición para revisar", renTitulo:"{a} mandó una rendición para revisar", renBoton:"Revisar la rendición",
    renGastos:["1 gasto", "{n} gastos"], renPie:"Te llega porque administrás o revisás los gastos del equipo.",
    renSumAsunto:["{a} sumó 1 comprobante a una rendición en revisión: «{c}»", "{a} sumó {n} comprobantes a una rendición en revisión: «{c}»"],
    renSumTitulo:["{a} sumó 1 comprobante a una rendición en revisión", "{a} sumó {n} comprobantes a una rendición en revisión"], renSumEtiqueta:"Rendición en revisión",
    pasAsunto:"{a} te asignó un pendiente en «{t}»", pasEtiqueta:"Pendiente asignado", pasTitulo:"{a} te asignó un pendiente", pasPara:"Para el {f}", pasBoton:"Ver el pendiente",
    pasPie:"Te llega porque alguien te asignó un paso de «Lo que sigue».", venAsunto:"Hoy vence: {p}", venEtiqueta:"Vence hoy", venTitulo:"Un pendiente tuyo vence hoy", venPie:"Te llega porque tenés un pendiente con fecha de hoy.", cadaPaso:"Lo que sigue" },
  en: { marca:"Toldot", desc:"Action Log", prefs:"To change what you get and when: <b>My preferences → Notifications</b>.",
    pedAsunto:"New access request: {q}", pedTexto:"{q} ({c}) asked to join Toldot.\n\nUntil you approve them, they can't see anything in Toldot. To approve or reject: open the app → Administration → Requests.",
    pedPre:"{q} asked to join the Log.", pedEtiqueta:"Access request", pedTitulo:"Someone wants to join the Log",
    pedParrafo:"Until you approve them, they can't see anything in the Log. You can approve them, with the right role, or reject them.",
    pedBoton:"Review the request", pedDonde:"In the app: Administration → Requests.", pedPie:"You're getting this because you're an administrator of the Log.",
    avComento:"{a} commented on your post", avNombro:"{a} mentioned you in {d}", unComentario:"a comment", unPosteo:"a post",
    avAsuntoResp:"{a} commented on “{t}”", avAsuntoMenc:"{a} mentioned you in “{t}”", avEtqResp:"Reply to your post", avEtqMenc:"You were mentioned",
    en:"in", avBoton:"View and reply", avPieResp:"You're getting this because someone commented on a post of yours.", avPieMenc:"You're getting this because someone mentioned you with @.",
    prAsunto:"This is what the Log's notifications look like", prTexto:"Hi{n}: this is a test email. Notifications will reach you like this.",
    prPre:"Test email: this is how notifications will reach you.", prEtiqueta:"Test email", prTitulo:"Hi{n}, this is how notifications reach you",
    prParrafo:"If you're reading this, the Log's email notifications reach you fine. Check it didn't land in Spam; if it did, mark it as “Not spam” and the next ones will reach your inbox.",
    abrir:"Open the Log", prPie:"You're getting this because you asked for it in My preferences.",
    accAsunto:"You can now sign in to Toldot", accTexto:"Hi{n}: your access to Toldot was approved. You can now sign in with your Google account.",
    accPre:"Your access was approved: you can sign in now.", accEtiqueta:"Access approved", accTitulo:"Hi{n}, you can sign in now",
    accParrafo:"An administrator approved your request. Sign in with the same Google account you used to ask: the first time you'll see a short tour.",
    accBoton:"Sign in to Toldot", accPie:"You're getting this because you asked to join Toldot.",
    brAsunto:"Welcome to Brújula", brTexto:"Hi{n}: you now have access to the Brújula folders.", brPre:"You now have access to the Brújula folders.", brEtiqueta:"Brújula", brTitulo:"Hi{n}, welcome", brParrafo:"You now have access to the Brújula folders, with material for your daily work. If something is missing, let us know.", brBoton:"Open Brújula", brPie:"You're getting this because you were given access to Brújula.",
    bpAsunto1:"There is 1 person waiting for access to Brújula", bpAsuntoN:"There are {n} people waiting for access to Brújula", bpPre:"Added to a spreadsheet, no access yet.", bpEtiqueta:"Brújula", bpTitulo1:"1 person is waiting for access", bpTituloN:"{n} people are waiting for access", bpMas:"and {n} more", bpBoton:"Open Toldot", bpPie:"You're getting this because you turned this notice on in Administration › Emails.",
    mencion:["mention","mentions"], respuesta:["reply","replies"], nueva:["new activity","new activities"], proximo:["upcoming event","upcoming events"],
    reTituloSem:"What happened from {a} to {b}", reTituloDia:"What happened since yesterday", reSem:"Your weekly summary", reDia:"Your daily summary",
    reMenc:"You were mentioned", reResp:"Replies to your posts", reNuevo:"New in the Log", reProx:"Starting soon",
    yMas:"and {n} more", respEn:"{n} {r} on “{t}”", rango:"{a} to {b}", rePieSem:"You're getting this because you chose a weekly summary. If nothing happened, none is sent.", rePieDia:"You're getting this because you chose a daily summary. If nothing happened, none is sent.",
    gasAsunto:"{a} flagged one of your expenses: “{c}”", gasEtiqueta:"Expense flagged", gasTitulo:"{a} asks you to fix an expense", gasDice:"What needs fixing", gasBoton:"See the expense",
    gasPie:"You're getting this because an admin flagged one of your expenses.", gasRutina:"Routine for {m}", gasSinConcepto:"an expense with no description",
    renAsunto:"{a} sent an expense report for review: “{c}”", renEtiqueta:"Report to review", renTitulo:"{a} sent an expense report for review", renBoton:"Review the report",
    renGastos:["1 expense", "{n} expenses"], renPie:"You're getting this because you manage or review the team's expenses.",
    renSumAsunto:["{a} added 1 receipt to a report under review: “{c}”", "{a} added {n} receipts to a report under review: “{c}”"],
    renSumTitulo:["{a} added 1 receipt to a report under review", "{a} added {n} receipts to a report under review"], renSumEtiqueta:"Report under review",
    pasAsunto:"{a} assigned you a to-do on “{t}”", pasEtiqueta:"Assigned to-do", pasTitulo:"{a} assigned you a to-do", pasPara:"Due {f}", pasBoton:"View the to-do",
    pasPie:"You're getting this because someone assigned you a step from “What's next”.", venAsunto:"Due today: {p}", venEtiqueta:"Due today", venTitulo:"One of your to-dos is due today", venPie:"You're getting this because you have a to-do dated today.", cadaPaso:"What's next" },
  pt: { marca:"Toldot", desc:"Registro de Ações", prefs:"Para mudar o que chega e quando: <b>Minhas preferências → Notificações</b>.",
    pedAsunto:"Novo pedido de acesso: {q}", pedTexto:"{q} ({c}) pediu para entrar no Toldot.\n\nEnquanto você não aprovar, não vê nada do Toldot. Para aprovar ou rejeitar: entre no app → Administração → Solicitações.",
    pedPre:"{q} pediu para entrar no Registro.", pedEtiqueta:"Pedido de acesso", pedTitulo:"Alguém quer entrar no Registro",
    pedParrafo:"Enquanto você não aprovar, não vê nada do Registro. Você pode aprovar, com o papel que corresponder, ou rejeitar.",
    pedBoton:"Revisar o pedido", pedDonde:"No app: Administração → Solicitações.", pedPie:"Chega porque você é administrador do Registro.",
    avComento:"{a} comentou na sua postagem", avNombro:"{a} mencionou você em {d}", unComentario:"um comentário", unPosteo:"uma postagem",
    avAsuntoResp:"{a} comentou em «{t}»", avAsuntoMenc:"{a} mencionou você em «{t}»", avEtqResp:"Resposta à sua postagem", avEtqMenc:"Mencionaram você",
    en:"em", avBoton:"Ver e responder", avPieResp:"Chega porque alguém comentou numa postagem sua.", avPieMenc:"Chega porque alguém mencionou você com @.",
    prAsunto:"Assim são os avisos do Registro", prTexto:"Olá{n}: este é um e-mail de teste. Os avisos vão chegar assim.",
    prPre:"E-mail de teste: assim vão chegar os avisos.", prEtiqueta:"E-mail de teste", prTitulo:"Olá{n}, assim chegam os avisos",
    prParrafo:"Se você está lendo isto, os avisos por e-mail do Registro chegam bem. Confira se não foi para o Spam; se foi, marque como «Não é spam» e os próximos vão chegar na caixa de entrada.",
    abrir:"Abrir o Registro", prPie:"Chega porque você pediu em Minhas preferências.",
    accAsunto:"Você já pode entrar no Toldot", accTexto:"Olá{n}: seu acesso ao Toldot foi aprovado. Você já pode entrar com sua conta do Google.",
    accPre:"Seu acesso foi aprovado: você já pode entrar.", accEtiqueta:"Acesso aprovado", accTitulo:"Olá{n}, você já pode entrar",
    accParrafo:"Um administrador aprovou seu pedido. Entre com a mesma conta do Google com a qual você pediu: na primeira vez mostramos um tour curto.",
    accBoton:"Entrar no Toldot", accPie:"Chega porque você pediu para entrar no Toldot.",
    brAsunto:"Boas-vindas à Brújula", brTexto:"Olá{n}: você já tem acesso às pastas da Brújula.", brPre:"Você já tem acesso às pastas da Brújula.", brEtiqueta:"Brújula", brTitulo:"Olá{n}, boas-vindas", brParrafo:"Você já tem acesso às pastas da Brújula, com material para o seu dia a dia. Se faltar algo, avise-nos.", brBoton:"Abrir a Brújula", brPie:"Chega porque deram a você acesso à Brújula.",
    bpAsunto1:"Há 1 pessoa esperando acesso à Brújula", bpAsuntoN:"Há {n} pessoas esperando acesso à Brújula", bpPre:"Cadastradas em uma planilha, ainda sem acesso.", bpEtiqueta:"Brújula", bpTitulo1:"1 pessoa espera acesso", bpTituloN:"{n} pessoas esperam acesso", bpMas:"e mais {n}", bpBoton:"Abrir o Toldot", bpPie:"Chega porque você ativou este aviso em Administração › E-mails.",
    mencion:["menção","menções"], respuesta:["resposta","respostas"], nueva:["atividade nova","atividades novas"], proximo:["evento próximo","eventos próximos"],
    reTituloSem:"O que aconteceu de {a} a {b}", reTituloDia:"O que aconteceu desde ontem", reSem:"Seu resumo da semana", reDia:"Seu resumo do dia",
    reMenc:"Mencionaram você", reResp:"Respostas às suas postagens", reNuevo:"Novo no Registro", reProx:"Começam em breve",
    yMas:"e mais {n}", respEn:"{n} {r} em «{t}»", rango:"{a} a {b}", rePieSem:"Chega porque você escolheu um resumo semanal. Se nada aconteceu, não chega.", rePieDia:"Chega porque você escolheu um resumo diário. Se nada aconteceu, não chega.",
    gasAsunto:"{a} observou uma despesa sua: «{c}»", gasEtiqueta:"Despesa observada", gasTitulo:"{a} pede que você corrija uma despesa", gasDice:"O que precisa ser corrigido", gasBoton:"Ver a despesa",
    gasPie:"Chega porque um administrador observou uma despesa sua.", gasRutina:"Rotina de {m}", gasSinConcepto:"uma despesa sem conceito",
    renAsunto:"{a} enviou uma prestação de contas para revisar: «{c}»", renEtiqueta:"Prestação para revisar", renTitulo:"{a} enviou uma prestação de contas para revisar", renBoton:"Revisar a prestação",
    renGastos:["1 despesa", "{n} despesas"], renPie:"Chega porque você administra ou revisa as despesas da equipe.",
    renSumAsunto:["{a} acrescentou 1 comprovante a uma prestação em revisão: «{c}»", "{a} acrescentou {n} comprovantes a uma prestação em revisão: «{c}»"],
    renSumTitulo:["{a} acrescentou 1 comprovante a uma prestação em revisão", "{a} acrescentou {n} comprovantes a uma prestação em revisão"], renSumEtiqueta:"Prestação em revisão",
    pasAsunto:"{a} atribuiu uma pendência a você em «{t}»", pasEtiqueta:"Pendência atribuída", pasTitulo:"{a} atribuiu uma pendência a você", pasPara:"Para {f}", pasBoton:"Ver a pendência",
    pasPie:"Chega porque alguém atribuiu a você um passo de «O que segue».", venAsunto:"Vence hoje: {p}", venEtiqueta:"Vence hoje", venTitulo:"Uma pendência sua vence hoje", venPie:"Chega porque você tem uma pendência com data de hoje.", cadaPaso:"O que segue" },
  he: { marca:"תולדות", desc:"יומן פעולות", prefs:"כדי לשנות מה מגיע ומתי: <b>ההעדפות שלי ← התראות</b>.",
    pedAsunto:"בקשת גישה חדשה: {q}", pedTexto:"{q} ({c}) ביקש/ה להצטרף לתולדות.\n\nכל עוד לא תאשר/י, אין לו/ה גישה לשום דבר בתולדות. לאישור או לדחייה: באפליקציה ← ניהול ← בקשות.",
    pedPre:"{q} ביקש/ה להצטרף לתולדות.", pedEtiqueta:"בקשת גישה", pedTitulo:"מישהו/י רוצה להצטרף לתולדות",
    pedParrafo:"כל עוד לא תאשר/י, אין לו/ה גישה לשום דבר בתולדות. אפשר לאשר, עם התפקיד המתאים, או לדחות.",
    pedBoton:"לבדיקת הבקשה", pedDonde:"באפליקציה: ניהול ← בקשות.", pedPie:"זה מגיע אליך כי את/ה מנהל/ת ביומן.",
    avComento:"{a} הגיב/ה לפוסט שלך", avNombro:"{a} הזכיר/ה אותך ב{d}", unComentario:"תגובה", unPosteo:"פוסט",
    avAsuntoResp:"{a} הגיב/ה על «{t}»", avAsuntoMenc:"{a} הזכיר/ה אותך ב«{t}»", avEtqResp:"תגובה לפוסט שלך", avEtqMenc:"הזכירו אותך",
    en:"ב־", avBoton:"לצפייה ולתגובה", avPieResp:"זה מגיע אליך כי מישהו/י הגיב/ה לפוסט שלך.", avPieMenc:"זה מגיע אליך כי מישהו/י הזכיר/ה אותך עם @.",
    prAsunto:"כך נראות ההתראות של היומן", prTexto:"שלום{n}: זה מייל ניסיון. ההתראות יגיעו אליך כך.",
    prPre:"מייל ניסיון: כך יגיעו אליך ההתראות.", prEtiqueta:"מייל ניסיון", prTitulo:"שלום{n}, כך מגיעות ההתראות",
    prParrafo:"אם את/ה קורא/ת את זה, ההתראות במייל מהיומן מגיעות אליך כמו שצריך. כדאי לבדוק שזה לא הגיע לספאם; אם כן, סמנו «לא ספאם» והבאות יגיעו לתיבת הדואר הנכנס.",
    abrir:"לפתיחת היומן", prPie:"זה מגיע אליך כי ביקשת את זה מההעדפות שלי.",
    accAsunto:"אפשר להיכנס לתולדות", accTexto:"שלום{n}: הגישה שלך לתולדות אושרה. אפשר להיכנס עם חשבון Google שלך.",
    accPre:"הגישה אושרה: אפשר להיכנס עכשיו.", accEtiqueta:"הגישה אושרה", accTitulo:"שלום{n}, אפשר להיכנס",
    accParrafo:"מנהל/ת אישר/ה את הבקשה שלך. היכנסו עם אותו חשבון Google שבו ביקשת: בפעם הראשונה יוצג סיור קצר.",
    accBoton:"כניסה לתולדות", accPie:"זה מגיע אליך כי ביקשת להצטרף לתולדות.",
    brAsunto:"ברוכים הבאים ל-Brújula", brTexto:"שלום{n}: כעת יש לך גישה לתיקיות של Brújula.", brPre:"כעת יש לך גישה לתיקיות של Brújula.", brEtiqueta:"Brújula", brTitulo:"שלום{n}, ברוכים הבאים", brParrafo:"כעת יש לך גישה לתיקיות של Brújula, עם חומרים לעבודה היומיומית שלך. אם משהו חסר, כתבו לנו.", brBoton:"לפתיחת Brújula", brPie:"ניתנה לך גישה ל-Brújula.",
    bpAsunto1:"ממתין אדם אחד לגישה ל-Brújula", bpAsuntoN:"ממתינים {n} אנשים לגישה ל-Brújula", bpPre:"נוספו לגיליון, עדיין בלי גישה.", bpEtiqueta:"Brújula", bpTitulo1:"אדם אחד ממתין לגישה", bpTituloN:"{n} אנשים ממתינים לגישה", bpMas:"ועוד {n}", bpBoton:"לפתיחת תולדות", bpPie:"זה מגיע אליך כי הפעלת את ההתראה הזו בניהול › מיילים.",
    mencion:["אזכור","אזכורים"], respuesta:["תגובה","תגובות"], nueva:["פעילות חדשה","פעילויות חדשות"], proximo:["אירוע קרוב","אירועים קרובים"],
    reTituloSem:"מה קרה בין {a} ל־{b}", reTituloDia:"מה קרה מאתמול", reSem:"הסיכום השבועי שלך", reDia:"הסיכום היומי שלך",
    reMenc:"הזכירו אותך", reResp:"תגובות לפוסטים שלך", reNuevo:"חדש ביומן", reProx:"מתחילים בקרוב",
    yMas:"ועוד {n}", respEn:"{n} {r} ב«{t}»", rango:"{a} עד {b}", rePieSem:"זה מגיע אליך כי בחרת בסיכום שבועי. אם לא קרה כלום, לא נשלח מייל.", rePieDia:"זה מגיע אליך כי בחרת בסיכום יומי. אם לא קרה כלום, לא נשלח מייל.",
    gasAsunto:"{a} העיר/ה על הוצאה שלך: «{c}»", gasEtiqueta:"הוצאה עם הערה", gasTitulo:"{a} מבקש/ת לתקן הוצאה שלך", gasDice:"מה צריך לתקן", gasBoton:"לצפייה בהוצאה",
    gasPie:"זה מגיע אליך כי מנהל/ת העיר/ה על הוצאה שלך.", gasRutina:"שגרה של {m}", gasSinConcepto:"הוצאה ללא תיאור",
    renAsunto:"{a} שלח/ה דוח הוצאות לבדיקה: «{c}»", renEtiqueta:"דוח לבדיקה", renTitulo:"{a} שלח/ה דוח הוצאות לבדיקה", renBoton:"לבדיקת הדוח",
    renGastos:["הוצאה אחת", "{n} הוצאות"], renPie:"זה מגיע אליך כי את/ה מנהל/ת או בודק/ת את הוצאות הצוות.",
    renSumAsunto:["{a} הוסיף/ה קבלה אחת לדוח שבבדיקה: «{c}»", "{a} הוסיף/ה {n} קבלות לדוח שבבדיקה: «{c}»"],
    renSumTitulo:["{a} הוסיף/ה קבלה אחת לדוח שבבדיקה", "{a} הוסיף/ה {n} קבלות לדוח שבבדיקה"], renSumEtiqueta:"דוח בבדיקה",
    pasAsunto:"{a} שייך/ת לך משימה ב«{t}»", pasEtiqueta:"משימה שהוקצתה", pasTitulo:"{a} שייך/ת לך משימה", pasPara:"עד {f}", pasBoton:"לצפייה במשימה",
    pasPie:"זה מגיע אליך כי מישהו/י שייך/ת לך שלב מתוך «מה הלאה».", venAsunto:"מועד היעד היום: {p}", venEtiqueta:"מסתיים היום", venTitulo:"משימה שלך מסתיימת היום", venPie:"זה מגיע אליך כי יש לך משימה עם תאריך של היום.", cadaPaso:"מה הלאה" },
};
export const textos = lang => TX[idioma(lang)];

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const iniciales = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0] || "").join("").toUpperCase() || "?";
const colorDe = n => COLORES[[...String(n || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORES.length];
export const enlaceAPosteo = (post, respuesta) => `${APP}?post=${encodeURIComponent(post)}${respuesta ? `&r=${encodeURIComponent(respuesta)}` : ""}`;
export const fechaLarga = (iso, lang = "es", zona = ZONA) => {
  const t = new Intl.DateTimeFormat(LOCALE[idioma(lang)], { timeZone: zonaValida(zona) ? zona : ZONA, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const fechaCorta = (iso, lang = "es") => new Intl.DateTimeFormat(LOCALE[idioma(lang)], { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(`${iso}T12:00:00Z`)).replace(".", "");
// Las @menciones resaltadas, sobre el texto ya escapado.
const resaltar = texto => esc(texto).replace(/(^|[^\w@])@(\w+)/g, (_, a, n) => `${a}<span style="color:${C.celesteOsc};font-weight:700;">@${n}</span>`);
const recortar = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
// Lo que escribió alguien va con dir="auto": un comentario en hebreo dentro
// de un correo en español (o al revés) se ordena solo.
const suyo = html => `<span dir="auto">${html}</span>`;

// De qué lado van las cosas: en hebreo, todo espejado.
const lado = lang => idioma(lang) === "he"
  ? { dir:"rtl", ini:"right", fin:"left", flecha:"←" }
  : { dir:"ltr", ini:"left", fin:"right", flecha:"→" };

function marco({ lang, pre, etiqueta, titulo, cuerpo, pie }){
  const L = idioma(lang), x = lado(L), T = TX[L];
  return `<!doctype html><html lang="${L}" dir="${x.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:${C.fondo};">
<div style="display:none;max-height:0;overflow:hidden;">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="${x.dir}" style="background:${C.fondo};"><tr><td align="center" style="padding:28px 12px;">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="${x.dir}" style="max-width:560px;font-family:${FUENTE};color:${C.texto};text-align:${x.ini};">
  <tr><td style="background:${C.petroleo};border-radius:18px 18px 0 0;padding:22px 28px;">
    <table role="presentation" cellpadding="0" cellspacing="0" dir="${x.dir}"><tr><td style="padding-${x.fin}:12px;line-height:0;"><img src="${APP}marca/toldot-correo.png" width="36" height="36" alt="" style="display:block;border:0;"></td>
      <td><div style="font-size:17px;font-weight:800;color:#fff;">${T.marca}</div>
          <div style="font-size:11px;font-weight:700;color:${C.celeste};letter-spacing:${L === "he" ? "0.5px" : "2.5px"};text-transform:uppercase;margin-top:2px;">${T.desc} · Team LatAm</div></td></tr></table>
  </td></tr>
  <tr><td style="background:#fff;padding:30px 28px 26px;border-left:1px solid ${C.borde};border-right:1px solid ${C.borde};">
    <div style="font-size:12px;font-weight:700;color:${C.celesteOsc};letter-spacing:${L === "he" ? "0" : "1.5px"};text-transform:uppercase;">${etiqueta}</div>
    <h1 style="margin:8px 0 18px;font-size:22px;line-height:1.3;font-weight:800;color:${C.petroleo};">${titulo}</h1>
    ${cuerpo}
  </td></tr>
  <tr><td style="background:#fff;border:1px solid ${C.borde};border-top:none;border-radius:0 0 18px 18px;padding:0 28px 24px;">
    <div style="border-top:1px solid ${C.borde};padding-top:16px;font-size:12px;line-height:1.6;color:${C.gris};">${pie}</div>
  </td></tr>
  <tr><td align="center" style="padding:16px 0 0;font-size:11px;color:${C.gris};">${T.marca} · Team LatAm</td></tr>
 </table></td></tr></table></body></html>`;
}
const boton = (texto, url, lang) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 4px;"><tr><td style="background:${C.petroleo};border-radius:999px;">
  <a href="${esc(url)}" style="display:inline-block;padding:13px 26px;font-family:${FUENTE};font-size:14px;font-weight:700;color:#fff;text-decoration:none;">${texto} ${lado(lang).flecha}</a></td></tr></table>`;
const avatar = nombre => `<td style="width:44px;vertical-align:top;"><div style="width:44px;height:44px;line-height:44px;border-radius:22px;background:${colorDe(nombre)};color:#fff;font-weight:800;font-size:15px;text-align:center;font-family:${FUENTE};">${esc(iniciales(nombre))}</div></td>`;

// El asunto lleva un nombre o un título que escribió alguien: sin saltos
// de línea (en un encabezado de correo, un salto empieza otro encabezado)
// y de un largo razonable.
export const asunto = s => String(s).replace(/[\r\n\t\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 150);

/* ---------- Pedido de acceso ---------- */
export function correoPedido({ nombre, correo, pedido_el, lang, zona }){
  const L = idioma(lang), T = TX[L], x = lado(L);
  const quien = nombre || correo;
  return {
    subject: asunto(conVars(T.pedAsunto, { q: quien })),
    text: `${conVars(T.pedTexto, { q: quien, c: correo })}\n${APP}\n`,
    html: marco({ lang: L,
      pre: conVars(T.pedPre, { q: quien }),
      etiqueta: T.pedEtiqueta, titulo: T.pedTitulo,
      cuerpo: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:${C.suave};border-radius:14px;"><tr><td style="padding:16px 18px;">
        <table role="presentation" cellpadding="0" cellspacing="0" dir="${x.dir}"><tr>${avatar(quien)}
          <td style="padding-${x.ini}:14px;"><div style="font-size:16px;font-weight:700;">${suyo(esc(quien))}</div>
          <div style="font-size:13px;color:${C.gris};margin-top:2px;" dir="ltr">${esc(correo)}</div>
          ${pedido_el ? `<div style="font-size:12px;color:${C.gris};margin-top:6px;">${esc(fechaLarga(pedido_el, L, zona))}</div>` : ""}</td></tr></table>
      </td></tr></table>
      <p style="font-size:15px;line-height:1.6;margin:18px 0 0;">${T.pedParrafo}</p>
      ${boton(T.pedBoton, APP, L)}
      <p style="font-size:12px;color:${C.gris};margin:10px 0 0;">${T.pedDonde}</p>`,
      pie: `${T.pedPie} ${T.prefs}`,
    }),
  };
}

/* ---------- Mención o respuesta, al momento ---------- */
export function correoAviso({ autor, titulo, tipo, texto, post, en, id, motivo, lang }){
  const L = idioma(lang), T = TX[L], x = lado(L);
  const icono = ICONOS[tipo] || "📌";
  const donde = en === "respuesta" ? T.unComentario : T.unPosteo;
  const encabezado = motivo === "respuestas" ? conVars(T.avComento, { a: suyo(esc(autor)) }) : conVars(T.avNombro, { a: suyo(esc(autor)), d: donde });
  const linea = asunto(conVars(motivo === "respuestas" ? T.avAsuntoResp : T.avAsuntoMenc, { a: autor, t: titulo }));
  const url = enlaceAPosteo(post, en === "respuesta" ? id : null);
  return {
    subject: linea,
    text: `${linea}:\n\n${recortar(texto, 600)}\n\n${T.avBoton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}.`,
      etiqueta: motivo === "respuestas" ? T.avEtqResp : T.avEtqMenc,
      titulo: encabezado,
      cuerpo: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}"><tr>${avatar(autor)}
        <td style="padding-${x.ini}:14px;"><div style="font-size:15px;font-weight:700;">${suyo(esc(autor))}</div>
        <div style="font-size:12px;color:${C.gris};margin-top:2px;">${T.en} <b style="color:${C.texto};">${icono} ${suyo(esc(titulo))}</b></div></td></tr></table>
      <div dir="auto" style="margin:16px 0 0;padding:14px 18px;border-${x.ini}:4px solid ${C.celeste};background:${C.suave};border-radius:${x.dir === "rtl" ? "12px 0 0 12px" : "0 12px 12px 0"};font-size:15px;line-height:1.6;">${resaltar(recortar(texto, 600))}</div>
      ${boton(T.avBoton, url, L)}`,
      pie: `${motivo === "respuestas" ? T.avPieResp : T.avPieMenc} ${T.prefs}`,
    }),
  };
}

/* ---------- Un paso de «Lo que sigue»: asignado, y el día que vence ---------- */
// datos: { autor (quien lo asignó), titulo (del posteo), tipo, texto (el paso), post, cuando (YYYY-MM-DD o vacío), lang }
const tarjetaDePaso = ({ L, x, autor, titulo, tipo, texto, cuando, vence }) => {
  const T = TX[L], icono = ICONOS[tipo] || "📌";
  const fecha = cuando ? `<div style="font-size:13px;font-weight:700;color:${vence ? C.petroleo : C.gris};margin-top:10px;">📅 ${esc(conVars(T.pasPara, { f: fechaCorta(cuando, L) }))}</div>` : "";
  return `${autor ? `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}" style="margin:0 0 14px;"><tr>${avatar(autor)}
      <td style="padding-${x.ini}:14px;"><div style="font-size:15px;font-weight:700;">${suyo(esc(autor))}</div>
      <div style="font-size:12px;color:${C.gris};margin-top:2px;">${T.cadaPaso} · <b style="color:${C.texto};">${icono} ${suyo(esc(titulo))}</b></div></td></tr></table>` : `<div style="font-size:12px;color:${C.gris};margin:0 0 10px;">${T.cadaPaso} · <b style="color:${C.texto};">${icono} ${suyo(esc(titulo))}</b></div>`}
    <div dir="auto" style="margin:0;padding:14px 18px;border-${x.ini}:4px solid ${C.celeste};background:${C.suave};border-radius:${x.dir === "rtl" ? "12px 0 0 12px" : "0 12px 12px 0"};font-size:15px;line-height:1.6;">${suyo(esc(recortar(texto, 300)))}${fecha}</div>`;
};
// La fecha del paso la escribe la app (siempre AAAA-MM-DD), pero por la API
// puede llegar cualquier cosa, y una fecha que no existe hacía que el correo
// no se pudiera armar: la función `avisar` se caía y el aviso se perdía
// (docs/AUDITORIA.md, S6). Sin una fecha de verdad, el correo sale sin fecha.
const fechaDePaso = c => /^\d{4}-\d{2}-\d{2}$/.test(String(c || "")) && !isNaN(Date.parse(`${c}T12:00:00Z`))
  && new Date(`${c}T12:00:00Z`).toISOString().slice(0, 10) === c ? c : "";
export function correoPaso({ autor, titulo, tipo, texto, post, cuando: pedida, lang }){
  const L = idioma(lang), T = TX[L], x = lado(L), cuando = fechaDePaso(pedida);
  const linea = asunto(conVars(T.pasAsunto, { a: autor, t: titulo }));
  const url = enlaceAPosteo(post);
  return {
    subject: linea,
    text: `${linea}:\n\n${recortar(texto, 300)}${cuando ? `\n${conVars(T.pasPara, { f: fechaCorta(cuando, L) })}` : ""}\n\n${T.pasBoton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}.`, etiqueta: T.pasEtiqueta, titulo: conVars(T.pasTitulo, { a: suyo(esc(autor)) }),
      cuerpo: `${tarjetaDePaso({ L, x, autor, titulo, tipo, texto, cuando })}
      ${boton(T.pasBoton, url, L)}`,
      pie: `${T.pasPie} ${T.prefs}`,
    }),
  };
}
// El recordatorio del día en que vence (lo manda supabase/avisos/vencimientos.mjs).
export function correoVence({ titulo, tipo, texto, post, cuando: pedida, lang }){
  const L = idioma(lang), T = TX[L], x = lado(L), cuando = fechaDePaso(pedida);
  const linea = asunto(conVars(T.venAsunto, { p: recortar(texto, 100) }));
  const url = enlaceAPosteo(post);
  return {
    subject: linea,
    text: `${linea}\n\n${T.cadaPaso}: ${titulo}\n${recortar(texto, 300)}\n\n${T.pasBoton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}.`, etiqueta: T.venEtiqueta, titulo: T.venTitulo,
      cuerpo: `${tarjetaDePaso({ L, x, autor: "", titulo, tipo, texto, cuando, vence: true })}
      ${boton(T.pasBoton, url, L)}`,
      pie: `${T.venPie} ${T.prefs}`,
    }),
  };
}

/* ---------- Un gasto observado (17/11/2026; Gastos y rendiciones, 27-gastos.sql) ---------- */
// datos: { autor (el admin que lo observó), concepto, texto (su comentario), moneda, monto, fecha (AAAA-MM-DD),
//          actividad (el título) o mes (AAAA-MM-01, si es la rutina del mes), gasto (su id), lang }
export const enlaceAGasto = id => `${APP}?gasto=${encodeURIComponent(id)}`;
// Los montos como en la app y en el Sheet del usuario: coma para los miles, punto para los centavos.
const NUM_CONTABLE = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const montoContable = (moneda, n) => n === null || n === undefined || n === "" || !isFinite(Number(n)) ? ""
  : `${String(moneda || "").slice(0, 3)} ${NUM_CONTABLE.format(Number(n))}`.trim();
const nombreDelMes = (mes, L) => /^\d{4}-(0[1-9]|1[0-2])/.test(String(mes || ""))
  ? new Intl.DateTimeFormat(LOCALE[L], { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${String(mes).slice(0, 7)}-15T12:00:00Z`)) : "";
export function correoGasto({ autor, concepto, texto, moneda, monto, fecha, actividad, mes, gasto, lang }){
  const L = idioma(lang), T = TX[L], x = lado(L);
  const que = recortar(concepto, 80) || T.gasSinConcepto;
  const donde = mes && nombreDelMes(mes, L) ? conVars(T.gasRutina, { m: nombreDelMes(mes, L) }) : recortar(actividad, 120);
  const detalle = [montoContable(moneda, monto), fechaDePaso(fecha) ? fechaCorta(fecha, L) : ""].filter(Boolean).join(" · ");
  const linea = asunto(conVars(T.gasAsunto, { a: autor, c: que }));
  const url = enlaceAGasto(gasto);
  return {
    subject: linea,
    text: `${linea}:\n\n${recortar(texto, 600)}\n\n${que}${detalle ? ` · ${detalle}` : ""}${donde ? `\n${T.en} ${donde}` : ""}\n\n${T.gasBoton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}.`, etiqueta: T.gasEtiqueta, titulo: conVars(T.gasTitulo, { a: suyo(esc(autor)) }),
      cuerpo: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}" style="background:${C.suave};border-radius:14px;"><tr><td style="padding:14px 18px;">
        <div style="font-size:16px;font-weight:700;">🧾 ${suyo(esc(que))}</div>
        ${detalle ? `<div dir="auto" style="font-size:13px;color:${C.gris};margin-top:4px;">${esc(detalle)}</div>` : ""}
        ${donde ? `<div style="font-size:12px;color:${C.gris};margin-top:4px;">${T.en} <b style="color:${C.texto};">${suyo(esc(donde))}</b></div>` : ""}
      </td></tr></table>
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}" style="margin:18px 0 0;"><tr>${avatar(autor)}
        <td style="padding-${x.ini}:14px;"><div style="font-size:15px;font-weight:700;">${suyo(esc(autor))}</div>
        <div style="font-size:12px;color:${C.gris};margin-top:2px;">${T.gasDice}</div></td></tr></table>
      <div dir="auto" style="margin:10px 0 0;padding:14px 18px;border-${x.ini}:4px solid ${C.celeste};background:${C.suave};border-radius:${x.dir === "rtl" ? "12px 0 0 12px" : "0 12px 12px 0"};font-size:15px;line-height:1.6;">${suyo(esc(recortar(texto, 600)))}</div>
      ${boton(T.gasBoton, url, L)}`,
      pie: `${T.gasPie} ${T.prefs}`,
    }),
  };
}

/* ---------- Una rendición mandada, para revisar (19/11/2026; Gastos y rendiciones, 27-gastos.sql) ---------- */
// datos: { autor (quien la mandó), actividad (el título) o mes (AAAA-MM-01, si es la rutina del mes), gastos (cuántos),
//          totales ({USD: 120.5, ARS: 5000}), rendicion (su id), lang, sumados }
// Con «sumados» (16/12/2026) es lo que la persona le sumó a una que ya estaba en revisión: gastos y totales cuentan solo eso.
export const enlaceARendicion = id => `${APP}?rendicion=${encodeURIComponent(id)}`;
export function correoRendicion({ autor, actividad, mes, gastos, totales, rendicion, lang, sumados }){
  const L = idioma(lang), T = TX[L], x = lado(L);
  const donde = mes && nombreDelMes(mes, L) ? conVars(T.gasRutina, { m: nombreDelMes(mes, L) }) : recortar(actividad, 120) || T.gasSinConcepto;
  const n = Math.max(0, Number(gastos) || 0), cuantos = n === 1 ? T.renGastos[0] : conVars(T.renGastos[1], { n });
  const monedas = Object.keys(totales || {}).filter(k => /^[A-Z]{3}$/.test(k)).sort((a, b) => a === "USD" ? -1 : b === "USD" ? 1 : a.localeCompare(b)).slice(0, 6);
  const plata = monedas.map(k => montoContable(k, totales[k])).filter(Boolean).join(" · ");
  const detalle = [cuantos, plata].filter(Boolean).join(" · ");
  const uno = n === 1 ? 0 : 1;
  const linea = asunto(conVars(sumados ? T.renSumAsunto[uno] : T.renAsunto, { a: autor, c: donde, n }));
  const url = enlaceARendicion(rendicion);
  return {
    subject: linea,
    text: `${linea}.\n\n${donde}${detalle ? `\n${detalle}` : ""}\n\n${T.renBoton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}.`, etiqueta: sumados ? T.renSumEtiqueta : T.renEtiqueta, titulo: conVars(sumados ? T.renSumTitulo[uno] : T.renTitulo, { a: suyo(esc(autor)), n }),
      cuerpo: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}" style="background:${C.suave};border-radius:14px;"><tr><td style="padding:14px 18px;">
        <div dir="auto" style="font-size:16px;font-weight:700;">🧾 ${suyo(esc(donde))}</div>
        ${detalle ? `<div dir="auto" style="font-size:13px;color:${C.gris};margin-top:4px;">${esc(detalle)}</div>` : ""}
      </td></tr></table>
      ${boton(T.renBoton, url, L)}`,
      pie: `${T.renPie} ${T.prefs}`,
    }),
  };
}

/* ---------- Lugares sin actividad (el primer lunes de cada mes, a los admin) ---------- */
// datos: { lugares: [{ pais (ya en el idioma), ultima (YYYY-MM-DD), hace (meses enteros), plan (YYYY-MM-DD o "") }], meses (el plazo), lang }
// Los textos con singular y plural van de a dos: [uno, varios].
const LU = {
  es: { asunto:["Lugares sin actividad: 1 país lleva {m} meses o más sin nada hecho", "Lugares sin actividad: {n} países llevan {m} meses o más sin nada hecho"],
    etiqueta:"Lugares sin actividad", titulo:["Hay 1 país sin actividad desde hace {m} meses o más", "Hay {n} países sin actividad desde hace {m} meses o más"],
    intro:"Es el aviso del primer lunes de cada mes. Cuenta como actividad una ya hecha (no una planificada) en el país o en una ciudad suya.",
    ultima:"Última actividad: {f} (hace {n} meses)", planeado:"Ya hay algo planeado: {f}", boton:"Ver los reportes", ejemplo:"Es un correo de ejemplo, para que veas cómo llega. El de verdad llega el primer lunes de cada mes.",
    pie:"Te llega porque sos administrador del Registro. El plazo ({m} meses) se elige en <b>Administración → Correos</b>." },
  en: { asunto:["Places with no activity: 1 country has had nothing done for {m} months or more", "Places with no activity: {n} countries have had nothing done for {m} months or more"],
    etiqueta:"Places with no activity", titulo:["1 country has had no activity for {m} months or more", "{n} countries have had no activity for {m} months or more"],
    intro:"This is the notice of the first Monday of each month. An activity counts if it was already done (not just planned) in the country or in one of its cities.",
    ultima:"Last activity: {f} ({n} months ago)", planeado:"Something is already planned: {f}", boton:"See the reports", ejemplo:"This is an example email, so you can see how it arrives. The real one arrives on the first Monday of each month.",
    pie:"You're getting this because you're an administrator of the Log. The period ({m} months) is set in <b>Administration → Emails</b>." },
  pt: { asunto:["Lugares sem atividade: 1 país está há {m} meses ou mais sem nada feito", "Lugares sem atividade: {n} países estão há {m} meses ou mais sem nada feito"],
    etiqueta:"Lugares sem atividade", titulo:["1 país está sem atividade há {m} meses ou mais", "{n} países estão sem atividade há {m} meses ou mais"],
    intro:"É o aviso da primeira segunda-feira de cada mês. Conta como atividade uma já realizada (não uma planejada) no país ou em uma cidade dele.",
    ultima:"Última atividade: {f} (há {n} meses)", planeado:"Já há algo planejado: {f}", boton:"Ver os relatórios", ejemplo:"É um e-mail de exemplo, para você ver como chega. O de verdade chega na primeira segunda-feira de cada mês.",
    pie:"Chega porque você é administrador do Registro. O prazo ({m} meses) é escolhido em <b>Administração → E-mails</b>." },
  he: { asunto:["מקומות ללא פעילות: מדינה אחת בלי שום פעילות כבר {m} חודשים או יותר", "מקומות ללא פעילות: {n} מדינות בלי שום פעילות כבר {m} חודשים או יותר"],
    etiqueta:"מקומות ללא פעילות", titulo:["מדינה אחת ללא פעילות כבר {m} חודשים או יותר", "{n} מדינות ללא פעילות כבר {m} חודשים או יותר"],
    intro:"זו ההתראה של יום שני הראשון בכל חודש. נחשבת פעילות כזו שכבר התבצעה (לא רק מתוכננת) במדינה או באחת מעריה.",
    ultima:"פעילות אחרונה: {f} (לפני {n} חודשים)", planeado:"כבר מתוכנן משהו: {f}", boton:"לצפייה בדוחות", ejemplo:"זה מייל לדוגמה, כדי שתראו איך זה מגיע. המייל האמיתי מגיע ביום שני הראשון בכל חודש.",
    pie:"זה מגיע אליך כי את/ה מנהל/ת של הרישום. התקופה ({m} חודשים) נקבעת ב<b>ניהול → מיילים</b>." },
};
export const textosDeLugares = lang => LU[idioma(lang)];
const mesYAnio = (iso, lang = "es") => new Intl.DateTimeFormat(LOCALE[idioma(lang)], { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00Z`));
export function correoLugares({ lugares, meses, lang, url = `${APP}?ir=reportes`, ejemplo = false }){
  const L = idioma(lang), T = LU[L], x = lado(L), M = TX[L];
  const n = lugares.length, i = n === 1 ? 0 : 1;
  // Un ejemplo (supabase/avisos/ejemplos.mjs) lo dice en el asunto y en el cuerpo.
  const linea = asunto((ejemplo ? "[Ejemplo] " : "") + conVars(T.asunto[i], { n, m: meses }));
  const titulo = conVars(T.titulo[i], { n, m: meses });
  const filas = lugares.map(l => ({ pais: String(l.pais), ult: conVars(T.ultima, { f: mesYAnio(l.ultima, L), n: l.hace }), plan: l.plan ? conVars(T.planeado, { f: fechaCorta(l.plan, L) }) : "" }));
  return {
    subject: linea,
    text: `${linea}\n\n${T.intro}\n${ejemplo ? `\n🧪 ${T.ejemplo}\n` : ""}\n${filas.map(f => `• ${f.pais}: ${f.ult}${f.plan ? `. ${f.plan}` : ""}`).join("\n")}\n\n${T.boton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}.`, etiqueta: T.etiqueta, titulo,
      cuerpo: `<p style="font-size:14px;line-height:1.6;margin:0 0 16px;color:${C.gris};">${esc(T.intro)}</p>
      ${ejemplo ? `<p style="font-size:13px;line-height:1.6;margin:0 0 16px;color:${C.gris};">🧪 ${esc(T.ejemplo)}</p>` : ""}
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}">${filas.map(f => `<tr><td style="padding:12px 16px;margin:0;border-${x.ini}:4px solid ${C.celeste};background:${C.suave};">
        <div style="font-size:16px;font-weight:800;color:${C.petroleo};">🌎 ${suyo(esc(f.pais))}</div>
        <div style="font-size:13px;color:${C.texto};margin-top:3px;">${esc(f.ult)}</div>
        ${f.plan ? `<div style="font-size:13px;font-weight:700;color:${C.celesteOsc};margin-top:3px;">📅 ${esc(f.plan)}</div>` : ""}</td></tr><tr><td style="height:8px;line-height:8px;font-size:0;">&nbsp;</td></tr>`).join("")}</table>
      ${boton(T.boton, url, L)}`,
      pie: `${conVars(T.pie, { m: meses })} ${M.prefs}`,
    }),
  };
}

/* ---------- El informe mensual (el día 1, a quienes eligió un admin) ---------- */
// datos: { mes ("2026-10"), vence (cuándo deja de andar el enlace, un instante), lang, zona, prueba }
// A propósito NO lleva ningún número: el informe se abre dentro del Registro, con la cuenta del equipo,
// y el enlace vence a las 48 horas (23-informe-mensual.sql). Lo que queda en la casilla es el aviso.
const INF = {
  es: { asunto:"Ya está el informe de {m}", etiqueta:"Informe mensual", titulo:"El informe de {m} ya está listo",
    parrafo:"Se abre dentro de Toldot: hace falta entrar con tu cuenta del equipo. Desde ahí lo podés ver como presentación, imprimir, guardar como PDF o bajar la planilla.",
    vence:"Este enlace deja de funcionar el {f} (48 horas después de enviado este correo).", despues:"Después de ese momento el correo ya no abre el informe: por seguridad, los números no viajan dentro del correo.",
    prueba:"Es un correo de prueba, para que veas cómo llega.", boton:"Abrir el informe", pie:"Te llega porque un administrador te sumó al informe mensual. Si no querés recibirlo, pedile que te saque de la lista." },
  en: { asunto:"The {m} report is ready", etiqueta:"Monthly report", titulo:"The {m} report is ready",
    parrafo:"It opens inside Toldot: you need to sign in with your team account. From there you can view it as a presentation, print it, save it as a PDF or download the spreadsheet.",
    vence:"This link stops working on {f} (48 hours after this email was sent).", despues:"After that, this email no longer opens the report: for security, the numbers don't travel inside the email.",
    prueba:"This is a test email, so you can see how it arrives.", boton:"Open the report", pie:"You're getting this because an administrator added you to the monthly report. If you don't want it, ask them to take you off the list." },
  pt: { asunto:"O relatório de {m} está pronto", etiqueta:"Relatório mensal", titulo:"O relatório de {m} está pronto",
    parrafo:"Abre dentro do Toldot: é preciso entrar com a sua conta da equipe. De lá você pode ver como apresentação, imprimir, salvar como PDF ou baixar a planilha.",
    vence:"Este link deixa de funcionar em {f} (48 horas depois do envio deste e-mail).", despues:"Depois disso, o e-mail não abre mais o relatório: por segurança, os números não viajam dentro do e-mail.",
    prueba:"É um e-mail de teste, para você ver como chega.", boton:"Abrir o relatório", pie:"Chega porque um administrador incluiu você no relatório mensal. Se não quiser recebê-lo, peça para ele tirar você da lista." },
  he: { asunto:"הדוח של {m} מוכן", etiqueta:"דוח חודשי", titulo:"הדוח של {m} מוכן",
    parrafo:"הוא נפתח בתוך תולדות: צריך להתחבר עם חשבון הצוות. משם אפשר לראות אותו כמצגת, להדפיס, לשמור כ-PDF או להוריד את הגיליון.",
    vence:"הקישור הזה יפסיק לעבוד ב{f} (48 שעות אחרי שליחת המייל).", despues:"אחרי הזמן הזה המייל כבר לא פותח את הדוח: מטעמי אבטחה, המספרים לא מועברים בתוך המייל.",
    prueba:"זה מייל ניסיון, כדי שתראו איך זה מגיע.", boton:"פתיחת הדוח", pie:"זה מגיע אליך כי מנהל/ת הוסיף/ה אותך לדוח החודשי. אם את/ה לא רוצה לקבל אותו, בקשו להוריד אתכם מהרשימה." },
};
export const textosDelInforme = lang => INF[idioma(lang)];
export const enlaceAlInforme = mes => `${APP}?informe=${encodeURIComponent(mes)}`;
export function correoInforme({ mes, vence, lang, zona, prueba = false }){
  const L = idioma(lang), T = INF[L], x = lado(L);
  const m = mesYAnio(`${mes}-01`, L), url = enlaceAlInforme(mes);
  // «el martes, 3 de noviembre, 09:30»: fechaLarga empieza con mayúscula, que en una frase en
  // español o portugués sobra.
  const larga = fechaLarga(vence, L, zona), hasta = L === "es" || L === "pt" ? larga.charAt(0).toLowerCase() + larga.slice(1) : larga;
  const linea = asunto(conVars(T.asunto, { m }));
  const aviso = conVars(T.vence, { f: hasta });
  return {
    subject: linea,
    text: `${linea}\n\n${T.parrafo}\n\n⏳ ${aviso}\n${T.despues}\n${prueba ? `\n${T.prueba}\n` : ""}\n${T.boton}: ${url}\n`,
    html: marco({ lang: L,
      pre: `${linea}. ${aviso}`, etiqueta: T.etiqueta, titulo: conVars(T.titulo, { m }),
      cuerpo: `<p style="font-size:15px;line-height:1.6;margin:0 0 16px;">${esc(T.parrafo)}</p>
      <div style="margin:0 0 6px;padding:14px 18px;border-${x.ini}:4px solid ${C.celesteOsc};background:${C.suave};border-radius:${x.dir === "rtl" ? "12px 0 0 12px" : "0 12px 12px 0"};font-size:14px;line-height:1.6;">
        <b style="color:${C.petroleo};">⏳ ${esc(aviso)}</b><br><span style="color:${C.gris};">${esc(T.despues)}</span></div>
      ${prueba ? `<p style="font-size:13px;line-height:1.6;margin:12px 0 0;color:${C.gris};">🧪 ${esc(T.prueba)}</p>` : ""}
      ${boton(T.boton, url, L)}`,
      pie: T.pie,
    }),
  };
}

/* ---------- Correo de prueba ---------- */
// Al aprobar un pedido de acceso (D26-A, 20/11/2026): le llega a quien lo pidió, a la dirección con la que entró con Google.
// No lleva «Mis preferencias»: todavía no tiene. De momento va en español (todavía no tiene idioma elegido).
export function correoAcceso({ nombre, lang }){
  const L = idioma(lang), T = TX[L];
  const primero = nombre ? String(nombre).split(" ")[0] : "";
  return {
    subject: T.accAsunto,
    text: `${conVars(T.accTexto, { n: primero ? " " + primero : "" })}\n${APP}\n`,
    html: marco({ lang: L,
      pre: T.accPre,
      etiqueta: T.accEtiqueta, titulo: conVars(T.accTitulo, { n: primero ? suyo(esc(primero)).replace(/^/, " ") : "" }),
      cuerpo: `<p style="font-size:15px;line-height:1.6;margin:0;">${T.accParrafo}</p>
      ${boton(T.accBoton, APP, L)}`,
      pie: T.accPie,
    }),
  };
}

// El mail de bienvenida de Brújula (23/11/2026): a quien le dieron acceso a las carpetas. Va en el idioma de la
// invitación (español, inglés, portugués o hebreo, este de derecha a izquierda). El botón lleva directo a la
// carpeta (un link de Drive) y, si no hay, a Toldot. Corto, como «Ya podés entrar».
export function correoBrujula({ nombre, lang, enlace }){
  const L = idioma(lang), T = TX[L];
  const primero = nombre ? String(nombre).split(" ")[0] : "";
  const url = /^https:\/\/drive\.google\.com\//.test(String(enlace || "")) ? String(enlace) : APP;
  return {
    subject: T.brAsunto,
    text: `${conVars(T.brTexto, { n: primero ? " " + primero : "" })}\n${url}\n`,
    html: marco({ lang: L,
      pre: T.brPre,
      etiqueta: T.brEtiqueta, titulo: conVars(T.brTitulo, { n: primero ? suyo(esc(primero)).replace(/^/, " ") : "" }),
      cuerpo: `<p style="font-size:15px;line-height:1.6;margin:0;">${T.brParrafo}</p>
      ${boton(T.brBoton, url, L)}`,
      pie: T.brPie,
    }),
  };
}

// El aviso a los admin (si lo prendieron en Administración › Correos): hay personas cargadas en una planilla de Brújula que
// todavía no recibieron acceso. Corto: cuántas y los primeros nombres; el resto se ve en la pantalla.
export function correoPendientesBrujula({ nombres, total, lang }){
  const L = idioma(lang), T = TX[L];
  const lista = nombres.slice(0, 10), n = Math.max(Number(total) || 0, nombres.length), mas = n - lista.length;
  const titulo = conVars(n === 1 ? T.bpTitulo1 : T.bpTituloN, { n });
  return {
    subject: asunto(conVars(n === 1 ? T.bpAsunto1 : T.bpAsuntoN, { n })),
    text: `${titulo}\n${lista.map(x => "• " + x).join("\n")}${mas > 0 ? "\n" + conVars(T.bpMas, { n: mas }) : ""}\n${APP}\n`,
    html: marco({ lang: L, pre: T.bpPre, etiqueta: T.bpEtiqueta, titulo,
      cuerpo: `<ul style="margin:0;padding-inline-start:20px;font-size:15px;line-height:1.7;">${lista.map(x => `<li>${suyo(esc(x))}</li>`).join("")}</ul>
      ${mas > 0 ? `<p style="font-size:14px;margin:8px 0 0;">${conVars(T.bpMas, { n: mas })}</p>` : ""}
      ${boton(T.bpBoton, APP, L)}`,
      pie: T.bpPie }),
  };
}

export function correoPrueba({ nombre, lang }){
  const L = idioma(lang), T = TX[L];
  const primero = nombre ? " " + String(nombre).split(" ")[0] : "";
  return {
    subject: T.prAsunto,
    text: `${conVars(T.prTexto, { n: nombre ? " " + nombre : "" })}\n${APP}\n`,
    html: marco({ lang: L,
      pre: T.prPre,
      etiqueta: T.prEtiqueta, titulo: conVars(T.prTitulo, { n: primero ? suyo(esc(primero.trim())).replace(/^/, " ") : "" }),
      cuerpo: `<p style="font-size:15px;line-height:1.6;margin:0;">${T.prParrafo}</p>
      ${boton(T.abrir, APP, L)}`,
      pie: `${T.prPie} ${T.prefs}`,
    }),
  };
}

/* ---------- Resumen (diario o semanal) ---------- */
// datos: { periodo:'daily'|'weekly', desde, hasta (ISO), lang, menciones:[{autor,titulo,texto,post,id,en}],
//          respuestas:[{titulo,post,autores:[...],n}], nuevos:[{titulo,tipo,autor,start,end,lugar,post}],
//          proximos:[{titulo,tipo,start,end,lugar,post}] }
export function correoResumen(d){
  const L = idioma(d.lang), T = TX[L], x = lado(L);
  const semanal = d.periodo === "weekly";
  const fila = (icono, titulo, sub, url) => `<tr><td style="padding:12px 0;border-bottom:1px solid ${C.borde};">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}"><tr><td style="width:34px;font-size:20px;vertical-align:top;">${icono}</td>
    <td><a href="${esc(url)}" style="font-size:14px;font-weight:700;color:${C.texto};text-decoration:none;">${titulo}</a>${sub ? `<div style="font-size:12px;color:${C.gris};margin-top:3px;line-height:1.5;">${sub}</div>` : ""}</td></tr></table></td></tr>`;
  const seccion = (t, filas, max = 5) => !filas.length ? "" : `<div style="margin:24px 0 4px;font-size:12px;font-weight:800;color:${C.petroleo};letter-spacing:1.2px;text-transform:uppercase;">${t}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">${filas.slice(0, max).join("")}${filas.length > max ? fila("✨", conVars(T.yMas, { n: filas.length - max }), "", APP) : ""}</table>`;
  const rango = (s, e) => !s ? "" : (e && e !== s ? conVars(T.rango, { a: fechaCorta(s, L), b: fechaCorta(e, L) }) : fechaCorta(s, L));
  const m = d.menciones || [], r = d.respuestas || [], n = d.nuevos || [], p = d.proximos || [];
  const cuenta = (k, [uno, varios]) => [k, k === 1 ? uno : varios];
  const numeros = [cuenta(m.length, T.mencion), cuenta(r.reduce((a, y) => a + (y.n || 1), 0), T.respuesta),
    cuenta(n.length, T.nueva), cuenta(p.length, T.proximo)].filter(([k]) => k > 0);
  const titulo = semanal ? conVars(T.reTituloSem, { a: fechaCorta(d.desde.slice(0, 10), L), b: fechaCorta(d.hasta.slice(0, 10), L) }) : T.reTituloDia;
  const partes = numeros.map(([k, l]) => `${k} ${l}`);
  return {
    subject: `${semanal ? T.reSem : T.reDia}: ${partes.join(", ")}`,
    text: `${titulo}\n\n${partes.join("\n")}\n\n${APP}\n`,
    html: marco({ lang: L,
      pre: partes.join(", ") + ".",
      etiqueta: semanal ? T.reSem : T.reDia, titulo,
      cuerpo: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" dir="${x.dir}"><tr>
        ${numeros.map(([k, l]) => `<td align="center" style="background:${C.suave};border-radius:12px;padding:12px 4px;"><div style="font-size:22px;font-weight:800;color:${C.petroleo};">${k}</div><div style="font-size:11px;color:${C.gris};">${l}</div></td><td style="width:8px;"></td>`).join("")}
      </tr></table>
      ${seccion(T.reMenc, m.map(y => fila("💬", `${suyo(esc(y.autor))} · ${suyo(esc(y.titulo))}`, `«${suyo(resaltar(recortar(y.texto, 120)))}»`, enlaceAPosteo(y.post, y.en === "respuesta" ? y.id : null))))}
      ${seccion(T.reResp, r.map(y => fila("↩️", conVars(T.respEn, { n: y.n, r: y.n === 1 ? T.respuesta[0] : T.respuesta[1], t: suyo(esc(y.titulo)) }), suyo(esc((y.autores || []).join(", "))), enlaceAPosteo(y.post))))}
      ${seccion(T.reNuevo, n.map(y => fila(ICONOS[y.tipo] || "📌", suyo(esc(y.titulo)), [suyo(esc(y.autor)), rango(y.start, y.end), suyo(esc(y.lugar))].filter(z => z && z !== '<span dir="auto"></span>').join(" · "), enlaceAPosteo(y.post))))}
      ${seccion(T.reProx, p.map(y => fila("⏰", suyo(esc(y.titulo)), [rango(y.start, y.end), suyo(esc(y.lugar))].filter(z => z && z !== '<span dir="auto"></span>').join(" · "), enlaceAPosteo(y.post))))}
      ${boton(T.abrir, APP, L)}`,
      pie: `${semanal ? T.rePieSem : T.rePieDia} ${T.prefs}`,
    }),
  };
}
