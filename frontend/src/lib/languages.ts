// The languages in the editor's dropdown, each with a small example that runs as it is.
// "java" must match DEFAULT_CODE in the backend's CodeService.java.
export const LANGUAGES = [
  { id: "java", label: "Java", starter: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, mentor!");
    }
}
` },
  { id: "python", label: "Python", starter: `print("Hello, mentor!")
` },
  { id: "javascript", label: "JavaScript", starter: `console.log("Hello, mentor!");
` },
  { id: "typescript", label: "TypeScript", starter: `const name: string = "mentor";
console.log(\`Hello, \${name}!\`);
` },
  { id: "cpp", label: "C++", starter: `#include <iostream>

int main() {
    std::cout << "Hello, mentor!" << std::endl;
    return 0;
}
` },
  { id: "c", label: "C", starter: `#include <stdio.h>

int main(void) {
    printf("Hello, mentor!\\n");
    return 0;
}
` },
  { id: "go", label: "Go", starter: `package main

import "fmt"

func main() {
	fmt.Println("Hello, mentor!")
}
` },
  { id: "sql", label: "SQL", starter: `CREATE TABLE greetings (name TEXT);
INSERT INTO greetings VALUES ('mentor'), ('student');
SELECT 'Hello, ' || name AS greeting FROM greetings;
` },
  { id: "html", label: "HTML", starter: `<h1>Hello, mentor!</h1>
<button onclick="this.textContent = 'Clicked'">Click me</button>
` },
  { id: "css", label: "CSS", starter: `h1 {
  color: tomato;
}
` },
];

export const starterFor = (id: string) => LANGUAGES.find((l) => l.id === id)?.starter ?? "";
