// Crea un usuario para iniciar sesión, o le cambia la contraseña.
//
//   npm run crear-usuario -- <usuario>                         crea el usuario (pregunta a qué persona corresponde)
//   npm run crear-usuario -- <usuario> --responsable "Dueña 1" lo vincula a esa persona sin preguntar
//   npm run crear-usuario -- <usuario> --reset                 cambia la contraseña y cierra todas sus sesiones
//
// La contraseña se pide por la consola sin mostrarla: nunca va como argumento (quedaría en el historial de la
// terminal), ni en el código, ni en los logs. Solo se guarda su hash argon2id.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { hashClave, MAX_CLAVE, MIN_CLAVE, normalizarUsuario, PATRON_USUARIO } from "../auth/claves";
import { normalizar } from "../comun/formato";

const salir = (mensaje: string): never => {
  console.error(`\n✗ ${mensaje}`);
  process.exit(1);
};

/** Lee una línea de la consola. Con `oculta`, no muestra lo que se escribe. */
function preguntar(texto: string, oculta = false): Promise<string> {
  const entrada = process.stdin;
  process.stdout.write(texto);
  if (!entrada.isTTY) {
    // Entrada redirigida (por ejemplo desde otro programa): se lee una línea, sin eco.
    return new Promise((resolver) => {
      let buffer = "";
      const alLeer = (dato: Buffer) => {
        buffer += dato.toString("utf8");
        const fin = buffer.indexOf("\n");
        if (fin >= 0) {
          entrada.off("data", alLeer);
          entrada.pause();
          entrada.unshift(Buffer.from(buffer.slice(fin + 1)));
          process.stdout.write("\n");
          resolver(buffer.slice(0, fin).replace(/\r$/, ""));
        }
      };
      entrada.on("data", alLeer);
      entrada.once("end", () => salir("Se terminó la entrada sin recibir el dato. No se guardó nada."));
      entrada.resume();
    });
  }
  return new Promise((resolver) => {
    let valor = "";
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding("utf8");
    const alTeclear = (teclas: string) => {
      for (const c of teclas) {
        if (c === "\r" || c === "\n") {
          entrada.setRawMode(false);
          entrada.pause();
          entrada.off("data", alTeclear);
          process.stdout.write("\n");
          return resolver(valor);
        }
        if (c === "\u0003") {
          entrada.setRawMode(false);
          process.stdout.write("\n");
          process.exit(130); // Ctrl+C
        }
        if (c === "\u007f" || c === "\b") {
          if (valor.length) {
            valor = [...valor].slice(0, -1).join("");
            if (!oculta) process.stdout.write("\b \b");
          }
          continue;
        }
        if (c < " ") continue; // otras teclas de control
        valor += c;
        if (!oculta) process.stdout.write(c);
      }
    };
    entrada.on("data", alTeclear);
  });
}

async function pedirClave(): Promise<string> {
  for (let intento = 1; intento <= 3; intento++) {
    const clave = await preguntar(`Contraseña (mínimo ${MIN_CLAVE} caracteres, no se ve al escribir): `, true);
    if ([...clave].length < MIN_CLAVE) {
      console.error(`  La contraseña tiene que tener al menos ${MIN_CLAVE} caracteres. Una frase de varias palabras sirve.`);
      continue;
    }
    if (clave.length > MAX_CLAVE) {
      console.error(`  La contraseña no puede superar los ${MAX_CLAVE} caracteres.`);
      continue;
    }
    const repetida = await preguntar("Repetila: ", true);
    if (repetida !== clave) {
      console.error("  No coinciden. Probá de nuevo.");
      continue;
    }
    return clave;
  }
  return salir("No se guardó nada.");
}

async function main() {
  let reset = false;
  let nombreResponsable: string | undefined;
  const posicionales: string[] = [];
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--reset") reset = true;
    else if (args[i] === "--responsable") nombreResponsable = args[++i];
    else if (args[i].startsWith("--")) salir(`Opción desconocida: ${args[i]}`);
    else posicionales.push(args[i]);
  }
  const crudo = posicionales[0];
  if (!crudo) salir("Indicá el usuario. Ejemplo: npm run crear-usuario -- maria   (o con --reset para cambiar la contraseña)");
  const usuario = normalizarUsuario(crudo!);
  if (!PATRON_USUARIO.test(usuario)) salir("El usuario puede tener minúsculas, números, punto, guion o guion bajo (de 3 a 30 caracteres), sin espacios.");
  if (!process.env.DATABASE_URL) salir("Falta DATABASE_URL (en el archivo .env).");

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const existente = await prisma.usuario.findUnique({ where: { usuario }, include: { responsable: true } });

    if (reset) {
      if (!existente) salir(`No existe el usuario «${usuario}». Para crearlo, corré el comando sin --reset.`);
      console.log(`Cambiar la contraseña de «${usuario}» (${existente!.responsable.nombre}).`);
      const clave = await pedirClave();
      await prisma.usuario.update({ where: { id: existente!.id }, data: { passwordHash: await hashClave(clave), sesionVersion: { increment: 1 } } });
      console.log(`✓ Contraseña cambiada. Las sesiones abiertas de «${usuario}» se cerraron: tiene que volver a entrar.`);
      return;
    }

    if (existente) salir(`El usuario «${usuario}» ya existe (es de ${existente.responsable.nombre}). Para cambiarle la contraseña usá --reset.`);
    const libres = await prisma.responsable.findMany({ where: { usuario: null }, orderBy: { orden: "asc" } });
    if (!libres.length) salir("Las dos personas de Configuración ya tienen usuario. Para cambiar una contraseña usá --reset.");

    let responsable = nombreResponsable ? libres.find((r) => normalizar(r.nombre) === normalizar(nombreResponsable)) : undefined;
    if (nombreResponsable && !responsable) salir(`«${nombreResponsable}» no es una persona sin usuario. Opciones: ${libres.map((r) => r.nombre).join(", ")}.`);
    if (!responsable) {
      if (libres.length === 1) responsable = libres[0];
      else {
        console.log("¿A qué persona corresponde este usuario? (su nombre es el que queda en el historial)");
        libres.forEach((r, i) => console.log(`  ${i + 1}) ${r.nombre}`));
        const n = Number(await preguntar("Número: "));
        responsable = libres[n - 1] ?? salir("Opción inválida. No se guardó nada.");
      }
    }
    console.log(`Crear el usuario «${usuario}» para ${responsable!.nombre}.`);
    const clave = await pedirClave();
    await prisma.usuario.create({ data: { usuario, passwordHash: await hashClave(clave), responsableId: responsable!.id } });
    console.log(`✓ Usuario «${usuario}» creado. Ya puede entrar al sistema.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => salir(e instanceof Error ? e.message : String(e)));
