pipeline {
    agent any

    environment {
        REGISTRY        = 'registry.example.com'   // eigene Registry eintragen
        IMAGE_NAME      = "${REGISTRY}/wahl-website"
        IMAGE_TAG       = "1.0.${env.BUILD_NUMBER}"
        K8S_NAMESPACE   = 'wahl'
    }

    tools { nodejs 'node22' }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Build') {
            steps {
                sh 'npm run build'
            }
        }

        stage('Test') {
            steps {
                sh 'npm test'
            }
        }

        stage('Docker Build & Push') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'registry-credentials',
                    usernameVariable: 'REG_USER',
                    passwordVariable: 'REG_PASS'
                )]) {
                    sh '''
                    echo "$REG_PASS" | docker login "$REGISTRY" -u "$REG_USER" --password-stdin
                    docker build -t "$IMAGE_NAME:$IMAGE_TAG" .
                    docker push "$IMAGE_NAME:$IMAGE_TAG"
                    '''
                }
            }
        }

        stage('Deploy to Kubernetes') {
            steps {
                withCredentials([file(credentialsId: 'kubeconfig', variable: 'KUBECONFIG')]) {
                    sh '''
                    sed -i "s|REGISTRY/wahl-website:BUILD_NUMBER|$IMAGE_NAME:$IMAGE_TAG|" k8s/deployment.yaml
                    kubectl apply -f k8s/namespace.yaml
                    kubectl apply -f k8s/pvc.yaml
                    kubectl apply -f k8s/service.yaml
                    kubectl apply -f k8s/ingress.yaml
                    kubectl apply -f k8s/deployment.yaml
                    kubectl -n "$K8S_NAMESPACE" rollout status deployment/wahl-website
                    '''
                }
            }
        }
    }

    post {
        success {
            echo "Deployment erfolgreich: ${IMAGE_NAME}:${IMAGE_TAG}"
        }
        failure {
            echo 'Pipeline fehlgeschlagen'
        }
        always {
            sh 'docker logout "$REGISTRY" || true'
            cleanWs()
        }
    }
}
