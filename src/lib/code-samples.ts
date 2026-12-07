import type { Lang } from "./code-eval";

export interface CodeSample {
  id: string;
  label: string;
  lang: Lang;
  code: string;
}

export const CODE_SAMPLES: CodeSample[] = [
  {
    id: "python",
    label: "Python",
    lang: "python",
    code: `# Average score and grade
scores = [72, 85, 90]
scores.append(64)
total = sum(scores)
average = total / len(scores)

if average >= 75:
    grade = "Pass"
else:
    grade = "Retry"
print(f"Average {average:.1f} -> {grade}")

# Count up with a loop
count = 0
for i in range(4):
    count += i
    print("Round", i)

# A reusable function
def square(n):
    result = n * n
    return result

answer = square(4)
print("Square:", answer)
`,
  },
  {
    id: "javascript",
    label: "JavaScript",
    lang: "javascript",
    code: `// Shopping cart total
const prices = [120, 80, 45];
let total = 0;

for (const p of prices) {
  total += p;
}

const tax = total * 0.18;
console.log(\`Pay \${total + tax}\`);

function discount(amount, percent) {
  return amount - (amount * percent) / 100;
}

const offer = discount(total, 10);
if (offer > 200) {
  console.log("Big order!");
} else {
  console.log("Small order");
}
`,
  },
  {
    id: "java",
    label: "Java",
    lang: "java",
    code: `public class Main {
    public static void main(String[] args) {
        int a = 7;
        int b = 2;
        double avg = (a + b) / 2.0;
        int half = a / b;

        int sum = 0;
        for (int i = 1; i <= 3; i++) {
            sum += i;
        }

        int[] arr = {4, 5, 6};
        arr[1] = 9;

        System.out.println("Sum: " + sum);
        System.out.printf("Avg %.2f%n", avg);
    }
}
`,
  },
  {
    id: "cpp",
    label: "C++",
    lang: "cpp",
    code: `#include <iostream>
using namespace std;

int add(int x, int y) {
    return x + y;
}

int main() {
    int r = add(3, 4);
    cout << "r = " << r << endl;

    int i = 0;
    while (i < 3) {
        i++;
    }
    cout << "i = " << i << endl;
    return 0;
}
`,
  },
];
