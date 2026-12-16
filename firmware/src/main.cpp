#include <Arduino.h>

// Встроенный светодиод на Arduino Uno — D13 (LED_BUILTIN),
// активный уровень HIGH.
constexpr uint8_t LED_PIN = LED_BUILTIN;

void setup() {
  Serial.begin(115200);
  delay(200);

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  Serial.println();
  Serial.println(F("ArduinoLabs firmware: Arduino Uno test"));
  Serial.print(F("LED pin: D"));
  Serial.println(LED_PIN);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println(F("LED ON"));
  delay(500);

  digitalWrite(LED_PIN, LOW);
  Serial.println(F("LED OFF"));
  delay(500);
}
