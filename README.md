# Zambrano Store — Sistema de Inventario y POS local

Sistema de punto de venta, inventario, caja, gastos, separados y respaldos para una tienda local. Corre en el PC de la tienda con Docker (PostgreSQL + aplicación Next.js compilada) y queda accesible desde el mismo PC y desde celulares u otros equipos de la red local.

## Requisitos

- Windows 10/11 con **Docker Desktop** (backend WSL2) instalado y funcionando.
- Internet solo para la primera instalación/actualización (descargar imágenes y dependencias) y para bajar nuevas versiones del proyecto.
- Para desplegar en la tienda **no se necesita Node.js**; todo corre dentro de Docker.

## 1. Instalación en el PC de la tienda

1. Instala y abre **Docker Desktop**. Comprueba en una terminal que responde:

   ```powershell
   docker --version
   docker compose version
   ```

2. Copia la carpeta del proyecto al PC (por ejemplo `C:\zambrano-store`), o clónala/descárgala del repositorio. El nombre de la carpeta no importa. No copies `node_modules`, `.next`, `.env`, `datos` ni `public/uploads` si vienes de otro equipo: se generan o viven en volúmenes.
3. Crea el archivo `.env` a partir de `.env.example` y define una contraseña propia para PostgreSQL:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edita `.env` y cambia `POSTGRES_PASSWORD`. Usa una contraseña sin caracteres especiales de URL (`@ : / # ?`). Si quieres otro puerto para la aplicación cambia `APP_PORT` (por defecto `3000`). **No cambies `POSTGRES_PASSWORD` después del primer arranque**: PostgreSQL solo la aplica al crear la base.
4. Con Docker Desktop abierto, desde la carpeta del proyecto ejecuta:

   ```powershell
   docker compose up -d --build
   ```

   La primera vez descarga imágenes y dependencias, compila la aplicación (`next build`) y levanta tres servicios:
   - `postgres`: base de datos (solo escucha en `127.0.0.1`, no expuesta a la red).
   - `migrador`: se ejecuta una vez, aplica las migraciones pendientes (`drizzle-kit migrate`) y crea las 7 categorías base si la tabla está vacía.
   - `app`: sirve la versión compilada (`next start`) en el puerto `3000` del contenedor.

5. Verifica el estado y abre `http://localhost:3000`:

   ```powershell
   docker compose ps
   docker compose logs migrador
   ```

   Debes ver `postgres` sano, `migrador` terminado con código 0 y `app` arriba/sana.
6. La primera vez la base queda **vacía pero con las 7 categorías base** (Correas, Billeteras y bolsos, Chaquetas, Busos, Camibusos, Camisetas, Perfumes), lista para crear productos. Si ya tienes una copia de seguridad, entra a **Respaldos** e impórtala.

## 2. Arranque automático al encender el PC

La app y PostgreSQL usan `restart: unless-stopped`, pero Docker Desktop debe iniciarse con Windows:

1. En Docker Desktop: **Settings → General → Start Docker Desktop when you sign in** y aplica los cambios.
2. En Windows, la sesión debe iniciar automáticamente para que Docker arranque sin intervención: cuenta de Windows sin contraseña o inicio de sesión automático configurado. El PC de la tienda es de uso exclusivo para esto.
3. Al encender el PC se inicia Windows → Docker Desktop → contenedores `postgres` y `app`. El `migrador` no se vuelve a ejecutar en cada reinicio (solo con `docker compose up`), porque las migraciones ya quedaron aplicadas.

Para comprobarlo: reinicia Docker Desktop (o el PC), espera unos segundos y ejecuta `docker compose ps`; abre `http://localhost:3000`.

## 3. Acceso desde el celular u otro computador (red local)

- El celular/otro PC y el PC de la tienda deben estar en la **misma red** Wi-Fi/LAN.
- En el PC de la tienda ejecuta `ipconfig` y anota la **IPv4** de la interfaz activa (por ejemplo `192.168.1.50`).
- Desde el otro dispositivo abre `http://192.168.1.50:3000` (cambia la IP por la tuya; si cambiaste `APP_PORT`, usa ese puerto).
- Si Windows lo solicita, permite el acceso desde la **red privada**; también puedes crear la regla manualmente en PowerShell como administrador (ajusta el puerto si cambiaste `APP_PORT`):

  ```powershell
  New-NetFirewallRule -DisplayName "Zambrano Store" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
  ```

- El sistema **no tiene login ni usuarios por diseño**: cualquier dispositivo de la red local que conozca la dirección entra. No expongas el puerto a internet ni lo publiques en el router.
- La IP puede cambiar con DHCP al reiniciar el router/PC; si pasa, vuelve a ejecutar `ipconfig` o reserva una IP fija para el PC en el router.
- El botón **Crear copia de seguridad** de Respaldos abre el diálogo nativo «Guardar como» solo en Chrome/Edge entrando por `http://localhost:3000` (contexto seguro). Desde el celular u otro PC por IP el navegador no lo permite y la copia se descarga normalmente en la carpeta de descargas del dispositivo.

## 4. Operación diaria y actualizaciones

Comandos útiles (desde la carpeta del proyecto):

```powershell
docker compose ps                 # estado de los servicios
docker compose logs -f app        # logs de la aplicación
docker compose down               # detener SIN borrar datos
docker compose up -d              # volver a iniciar
```

> **Nunca uses `docker compose down -v`** en la tienda: `-v` borra los volúmenes (base de datos, fotos y copias internas). Los datos solo se pierden si se eliminan los volúmenes o desde **Respaldos → Eliminar todos los datos**.

### Actualizar a una versión nueva

En tu PC de desarrollo subes los cambios a GitHub. En el PC de la tienda:

1. Detén la versión anterior (opcional pero recomendado): `docker compose down`.
2. Consigue la versión nueva del proyecto:
   - Copia/descomprime el proyecto actualizado **encima de la misma carpeta** conservando el archivo `.env`, o
   - si el equipo tiene el repositorio clonado, ejecuta `git pull` (en el PC del cliente no se enlaza al repositorio: se copia la carpeta nueva).
3. Ejecuta:

   ```powershell
   docker compose up -d --build
   ```

La imagen se reconstruye con el código nuevo, el `migrador` aplica automáticamente las migraciones pendientes y la app arranca. Los datos, fotos y respaldos internos viven en volúmenes nombrados con nombres fijos (independientes del nombre de la carpeta), por lo que sobreviven a reconstrucciones y cambios de carpeta. No ejecutes dos copias del proyecto al mismo tiempo en el mismo PC (los nombres de contenedores son fijos): si usas otra carpeta, detén antes la anterior con `docker compose down`.

## 5. Respaldos y paso a otro equipo

En **Respaldos** (`/respaldos`):

- **Crear copia de seguridad**: genera un `.zip` con `respaldo.json` (las 11 tablas y las secuencias) y las fotos de productos, y lo guarda en la carpeta que elijas (por ejemplo, tu carpeta local de Google Drive). El sistema conserva además la última copia interna, descargable con **Descargar última copia**.
- **Importar copia**: reemplaza todos los datos actuales por los de la copia (incluidas fotos y consecutivos). Todo ocurre en una transacción; si la copia es inválida no modifica nada.
- **Eliminar todos los datos**: exige escribir `ELIMINAR`; borra tablas, fotos y la copia interna del sistema, pero no los archivos que hayas guardado fuera (Drive, carpetas personales).

Datos persistentes (volúmenes Docker):

| Volumen | Contenido | Ruta en el contenedor |
|---|---|---|
| `zambrano-store-inventario_postgres_data` | Base de datos PostgreSQL | `/var/lib/postgresql/data` |
| `zambrano-store-uploads` | Fotos de productos | `/app/public/uploads` |
| `zambrano-store-respaldos` | Última copia interna | `/app/datos/respaldos` |

Para pasar a un PC nuevo: instala con este README en el equipo nuevo y, en **Respaldos**, importa el `.zip` de la copia más reciente. Si empiezas de cero, la base nueva ya trae las 7 categorías base.

## 6. Desarrollo local

Requiere Node.js (probado con Node 24) para ejecutar `npm`; la base puede seguir en Docker:

1. En `.env`, `DATABASE_URL` debe apuntar a `localhost:5432` (como en `.env.example`).
2. Levanta solo PostgreSQL: `docker compose up -d postgres`.
3. `npm install` y `npm run dev` → `http://localhost:3000`.

Otros comandos:

```powershell
npx drizzle-kit generate        # generar migración tras cambiar src/db/schema.ts
npx drizzle-kit migrate         # aplicar migraciones a la base de desarrollo
npm run seed                    # datos ficticios de prueba (productos, clientes, etc.)
npm run seed:categorias         # solo las 7 categorías base si la tabla está vacía
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Notas de desarrollo con Docker: `docker compose up -d postgres` levanta solo la base; para probar el despliegue completo usa `docker compose up -d --build`. El compose de desarrollo y el de producción comparten los nombres de volúmenes, así que los datos de prueba del contenedor no son los mismos que los archivos locales de `npm run dev` (este último usa `public/uploads` y `datos/` del proyecto).

## 7. Estructura y solución de problemas

- `Dockerfile`: imagen multi-etapa; `migrador` aplica migraciones/categorías y `runner` ejecuta la app compilada con `next start` en `0.0.0.0:3000` como usuario no root.
- `docker-compose.yml`: servicios `postgres`, `migrador` y `app`, con volúmenes nombrados y healthchecks.
- `.env.example`: variables de ejemplo; nunca subas `.env` a Git.

| Problema | Causa / solución |
|---|---|
| `docker compose up` falla pidiendo `POSTGRES_PASSWORD` | Falta crear `.env` desde `.env.example` y definir la contraseña. |
| El build falla con `/app/public: not found` | El proyecto descargado es una versión anterior sin la carpeta `public`; usa la versión actual del repositorio o crea una carpeta vacía `public` en la carpeta del proyecto y reintenta `docker compose up -d --build`. |
| El puerto 3000 está ocupado | Cambia `APP_PORT=3001` (u otro) en `.env` y ejecuta `docker compose up -d`. |
| La app no arranca y `migrador` falla | Revisa `docker compose logs migrador`; la app espera a que el migrador termine bien. |
| `password authentication failed` tras cambiar `.env` | La clave de PostgreSQL solo se aplica al crear el volumen; restaura la clave anterior o restaura un respaldo en un volumen nuevo. |
| Al prender el PC no arranca solo | Verifica «Start Docker Desktop when you sign in» y que Windows inicie sesión automáticamente; revisa `docker compose ps` después de abrir Docker Desktop. |
| El celular no conecta | Misma red Wi-Fi/LAN, perfil de red de Windows en Privada, firewall permitiendo TCP 3000, router sin aislamiento de clientes, IP vigente según `ipconfig`. |
| Desde el celular no aparece el diálogo de carpeta al crear respaldo | Comportamiento esperado (solo `localhost`/HTTPS); se descarga el ZIP en Descargas. |
| Quiero reiniciar todo desde cero (solo pruebas) | Primero crea y guarda un respaldo; luego `docker compose down -v` borra los volúmenes. Nunca lo hagas en la tienda sin respaldo verificado. |
