import { join } from 'node:path';
import { App, CfnOutput, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { Code, Function, Runtime } from 'aws-cdk-lib/aws-lambda';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';

const app = new App();
const stage = app.node.tryGetContext('stage');
if (stage !== 'dev' && stage !== 'prod') {
  throw new Error('Use -c stage=dev or -c stage=prod');
}

const account = process.env.CDK_DEFAULT_ACCOUNT;
const region = process.env.CDK_DEFAULT_REGION;
if (!account || !region) {
  throw new Error('CDK could not resolve the AWS account or region');
}

const stack = new Stack(app, `CdkLambda-${stage}`, { env: { account, region } });
const logGroup = new LogGroup(stack, 'HealthLogs', {
  retention: RetentionDays.ONE_WEEK,
  removalPolicy: RemovalPolicy.DESTROY,
});
const role = new Role(stack, 'HealthRole', {
  assumedBy: new ServicePrincipal('lambda.amazonaws.com'),
});
logGroup.grantWrite(role);

const health = new Function(stack, 'HealthFunction', {
  runtime: Runtime.NODEJS_22_X,
  handler: 'index.handler',
  code: Code.fromAsset(join(__dirname, '..', 'lambda')),
  environment: { APP_STAGE: stage },
  role,
  logGroup,
});

const api = new HttpApi(stack, 'HealthApi');
api.addRoutes({
  path: '/health',
  methods: [HttpMethod.GET],
  integration: new HttpLambdaIntegration('HealthIntegration', health),
});

new CfnOutput(stack, 'HealthUrl', { value: `${api.apiEndpoint}/health` });
