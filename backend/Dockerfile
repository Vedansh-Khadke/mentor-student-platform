# Render builds this file for us; you don't need Docker installed.
#
# Stage 1 "build": a big image with Maven + JDK compiles the code into app.jar
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q dependency:go-offline           # download libraries first (cached between builds)
COPY src ./src
RUN mvn -q package -DskipTests && cp target/*.jar app.jar

# Stage 2 "run": a small image with only the Java runtime + our jar
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/app.jar app.jar
# Render's free plan has 512 MB of memory: keep Java's memory use inside that.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+UseSerialGC -Xss512k"
EXPOSE 8080
# Render tells the app which port to use in $PORT (application.properties reads it).
CMD ["java", "-jar", "app.jar"]
