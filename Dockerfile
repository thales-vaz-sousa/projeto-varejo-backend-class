# ---------------------------------------------------------------- Etapa 1: compilar
# A imagem do Maven já traz o JDK 25. Nada precisa estar instalado na máquina de quem builda.
FROM maven:3.9.12-eclipse-temurin-25 AS construcao
WORKDIR /app

# Copia só o pom.xml antes do código: se o código mudar mas as dependências não, o Docker reaproveita
# esta camada e não baixa tudo de novo (build bem mais rápido).
COPY pom.xml ./
RUN mvn -B -ntp dependency:go-offline

COPY src/ src/
# Os testes unitários rodam em "./mvnw test"; o build da imagem só empacota o jar executável.
RUN mvn -B -ntp -DskipTests package

# ---------------------------------------------------------------- Etapa 2: rodar
# Só o JRE (sem Maven nem código-fonte): imagem menor e com menos coisa para atacar.
FROM eclipse-temurin:25-jre-noble
# curl é usado só pelo HEALTHCHECK abaixo.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

# Usuário sem privilégios: se alguém invadir a aplicação, não é root dentro do container.
RUN groupadd --system gamestore && useradd --system --gid gamestore --create-home gamestore
WORKDIR /app
COPY --from=construcao /app/target/gamestore-1.0-SNAPSHOT.jar app.jar
# O arquivo de log JSON (logs/gamestore.json) precisa de uma pasta gravável.
RUN mkdir -p /app/logs && chown -R gamestore:gamestore /app
USER gamestore

EXPOSE 8080
# Usa até 75% da memória do container, em vez do tamanho da máquina inteira.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"

# O Docker consulta /actuator/health: a API só conta como "healthy" se o banco e o RabbitMQ responderem.
HEALTHCHECK --interval=10s --timeout=3s --start-period=60s --retries=5 \
    CMD curl -fs http://localhost:8080/actuator/health > /dev/null || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
