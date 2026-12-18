# Lambda y HTTP API con AWS CDK

Deploy de una Lambda con una ruta pública `GET /health`, un rol de ejecución y un grupo de CloudWatch Logs con retención de una semana. El mismo código de infraestructura en TypeScript genera un stack independiente para cada entorno.

## Requisitos

- Bash en Linux, macOS o WSL; no se asume PowerShell.
- Git, Node.js 22 o 24, npm, AWS CLI v2 y curl 7.76 o posterior.
- Cuenta de laboratorio y perfil de AWS configurado. Se necesitan permisos para usar CloudFormation y los roles de despliegue y publicación del bootstrap de CDK. El rol de ejecución de CloudFormation debe poder crear los recursos del stack: Lambda, API Gateway, IAM y CloudWatch Logs.
- Si no hay bootstrap moderno en la cuenta y región de destino, necesitás permisos para crearlo o que lo prepare el administrador. La demo es pública y los recursos pueden generar cargos.

## Instalación y configuración

1. Cloná el repositorio y entrá a la carpeta:

```bash
git clone https://github.com/frenchita/cdk-lambda-http-api.git
cd cdk-lambda-http-api
```

2. Copiá la configuración de ejemplo e instalá las dependencias locales:

```bash
cp .env.example .env
npm install
```

3. Editá `.env` antes de cargarlo:

| Variable | Valor |
| --- | --- |
| `AWS_PROFILE` | Nombre de un perfil configurado en AWS CLI para tu cuenta de laboratorio. Reemplazá `mi-sandbox`; no pegues credenciales. |
| `AWS_REGION` | Región habilitada donde querés desplegar. `us-east-1` es solo un ejemplo. |
| `AWS_DEFAULT_REGION` | Dejá la referencia a `AWS_REGION` para mantener el mismo destino en ambas variables. |

```bash
source .env
```

Si el perfil usa IAM Identity Center y no tenés una sesión activa:

```bash
aws sso login --profile "$AWS_PROFILE"
```

Verificá que `Account` y `Arn` correspondan a la cuenta y al rol esperados:

```bash
aws sts get-caller-identity
```

## Revisar y desplegar

Si la cuenta y región todavía no tienen el bootstrap moderno de CDK, ejecutá:

```bash
npm run cdk -- bootstrap "aws://$(aws sts get-caller-identity --query Account --output text)/$AWS_REGION"
```

Chequeá tipos, sintetizá el template y revisá el diff. El contexto `stage` es obligatorio y elige el stack, no la cuenta de AWS.

```bash
npm run typecheck
npm run cdk -- synth CdkLambda-dev -c stage=dev
npm run cdk -- diff CdkLambda-dev -c stage=dev --change-set=false
```

Desplegá `dev`. Si CDK pide aprobación por ampliaciones de permisos, revisalas antes de aceptar.

```bash
npm run cdk -- deploy CdkLambda-dev -c stage=dev --require-approval broadening --outputs-file outputs.dev.json
```

Para probar `prod` en laboratorio, podés usar la misma cuenta: el stack y la API son distintos. Si usás otra cuenta o región, actualizá y cargá `.env`, confirmá la identidad y verificá el bootstrap antes del diff. No uses esta ruta pública tal cual en producción.

```bash
npm run cdk -- diff CdkLambda-prod -c stage=prod --change-set=false
npm run cdk -- deploy CdkLambda-prod -c stage=prod --require-approval broadening --outputs-file outputs.prod.json
```

## Verificación

```bash
HEALTH_URL=$(node -p 'require("./outputs.dev.json")["CdkLambda-dev"].HealthUrl')
curl --fail-with-body --silent --show-error "$HEALTH_URL"
printf '\n'
```

Salida esperada para `dev`:

```text
{"ok":true,"stage":"dev"}
```

Para `prod`, leé `outputs.prod.json` con la clave `CdkLambda-prod`; el valor de `stage` debe ser `prod`.

## Estructura

```text
.
├── .env.example       Configuración de perfil y región para Bash.
├── .gitignore         Excluye configuración local y archivos generados.
├── README.md          Instalación, despliegue y limpieza.
├── bin/
│   └── app.ts         Stack CDK: Lambda, API, permisos y logs.
├── cdk.json           Comando que CDK usa para ejecutar la aplicación.
├── lambda/
│   └── index.js       Handler de GET /health, sin dependencias.
├── package.json       Dependencias y scripts locales.
└── tsconfig.json      Configuración de TypeScript para la infraestructura.
```

## Limpieza

Eliminá `dev` con el perfil y región que usaste para crearlo. El stack borra también su grupo de logs.

```bash
npm run cdk -- destroy CdkLambda-dev -c stage=dev
```

Si desplegaste `prod`, cargá primero su configuración si era distinta:

```bash
npm run cdk -- destroy CdkLambda-prod -c stage=prod
```

No borres el stack compartido `CDKToolkit` como parte de esta limpieza. Si el bootstrap se creó exclusivamente para una cuenta temporal, coordiná su baja con el administrador de esa cuenta; el bucket de assets puede contener archivos o versiones retenidas.

## Solución de problemas

- `The config profile (mi-sandbox) could not be found`: reemplazá el nombre de ejemplo en `.env` por un perfil configurado, volvé a cargarlo y verificá la identidad.
- `SSM parameter /cdk-bootstrap/hnb659fds/version not found`: confirmá cuenta y región. Si falta el bootstrap estándar, hacelo o pedíselo al administrador.
- `Use -c stage=dev or -c stage=prod`: pasá el contexto correspondiente a todas las operaciones de CDK sobre ese stack.
- `curl: (22) The requested URL returned error: 404`: llamá por GET a la URL exacta de `HealthUrl`. No agregues el nombre del entorno como prefijo en la ruta.

## Licencia

Dominio público ([The Unlicense](https://unlicense.org)). Podés usar, copiar, modificar, distribuir y vender este código, para lo que quieras, sin pedir permiso y sin nombrar al autor. Ver [LICENSE](LICENSE).

---

📖 Tutorial completo: https://danielsegovia.com/tutoriales/desplegar-lambda-aws-cdk-typescript/
