// Конвейер CI/CD: проверка, сборка образов, публикация в реестр, развертывание в Kubernetes.
pipeline {
  agent any

  environment {
    REGISTRY = 'ghcr.io/ultimultigamer/newzello'
    TAG = "${env.GIT_COMMIT?.take(8) ?: env.BUILD_NUMBER}"
    KUBE_NAMESPACE = 'newzello'
  }

  options {
    timestamps()
    timeout(time: 30, unit: 'MINUTES')
    disableConcurrentBuilds()
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Install') {
      steps {
        sh 'npm ci'
      }
    }

    stage('Build and test') {
      steps {
        sh 'npm run build'
        sh 'npm test'
      }
    }

    stage('Docker images') {
      steps {
        script {
          def images = [
            'auth-service'        : 'services/auth-service',
            'catalog-service'     : 'services/catalog-service',
            'subscription-service': 'services/subscription-service',
            'billing-service'     : 'services/billing-service',
            'gateway'             : 'gateway',
          ]
          def builds = images.collectEntries { name, path ->
            [(name): {
              sh "docker build -f deploy/docker/node-service.Dockerfile --build-arg SERVICE_PATH=${path} -t ${REGISTRY}/${name}:${TAG} ."
            }]
          }
          builds['client'] = {
            sh "docker build -f deploy/docker/client.Dockerfile -t ${REGISTRY}/client:${TAG} ."
          }
          parallel builds
        }
      }
    }

    stage('Integration test') {
      steps {
        sh 'docker compose up -d --build'
        sh 'GATEWAY_URL=http://localhost:4000/graphql node scripts/e2e.mjs'
      }
      post {
        always {
          sh 'docker compose down -v'
        }
      }
    }

    stage('Push') {
      when { branch 'main' }
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh 'echo "$REG_PASS" | docker login ghcr.io -u "$REG_USER" --password-stdin'
          sh '''
            for image in auth-service catalog-service subscription-service billing-service gateway client; do
              docker push ${REGISTRY}/${image}:${TAG}
            done
          '''
        }
      }
    }

    stage('Deploy') {
      when { branch 'main' }
      steps {
        withCredentials([
          file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG'),
          string(credentialsId: 'jwt-secret', variable: 'JWT_SECRET'),
          string(credentialsId: 'internal-token', variable: 'INTERNAL_TOKEN'),
          string(credentialsId: 'admin-password', variable: 'ADMIN_PASSWORD'),
        ]) {
          sh 'kubectl apply -k deploy/k8s'
          sh '''
            kubectl -n ${KUBE_NAMESPACE} create secret generic newzello-secrets \
              --from-literal=JWT_SECRET="$JWT_SECRET" \
              --from-literal=INTERNAL_TOKEN="$INTERNAL_TOKEN" \
              --from-literal=ADMIN_PASSWORD="$ADMIN_PASSWORD" \
              --dry-run=client -o yaml | kubectl apply -f -
          '''
          sh '''
            for image in auth-service catalog-service subscription-service billing-service gateway client; do
              kubectl -n ${KUBE_NAMESPACE} set image deployment/${image} ${image}=${REGISTRY}/${image}:${TAG}
            done
            for image in auth-service catalog-service subscription-service billing-service gateway client; do
              kubectl -n ${KUBE_NAMESPACE} rollout status deployment/${image} --timeout=180s
            done
          '''
        }
      }
    }
  }

  post {
    failure {
      echo 'Сборка завершилась ошибкой, развертывание не выполнялось'
    }
  }
}
