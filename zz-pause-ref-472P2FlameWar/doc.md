# Can LLM Serve as a Mediator in Online Flame Wars?

# 0\. **Preparation**

* Paper Reading:  
  * Before starting the project, first read the following two papers carefully to get prior knowledge about LLM-as-a-judge:  
    * [From Generation to Judgment: Opportunities and Challenges of LLM-as-a-judge](https://arxiv.org/abs/2411.16594) (***Section 1, Section 2 and Section 4.2***)  
* Dataset Preparation:  
  * Download all data in this [Google Drive folder](https://drive.google.com/file/d/1rflrKTgypjmF53ErkFSmSWhxb8RLA0Qz/view?usp=sharing)   
  * There are 6 subdataset with different topics  
  * Each subdataset contains a list of flame war conversations (end with .json) between two target users (Threads field)  
* Environment Requirements  
  * Google Colab with a T4 GPU  
  * Transformers package

# **1\. Using LLMs to Produce Mediation**

* Objective: Generate judgment and steering messages for online flame war conversations using a Large Language Model (LLM).  
* Step-by-Step Instructions:  
  * Load the Dataset:  
    * Write Python code to read each JSON file and flatten the conversation thread into a chronological list of messages.  
  * Set Up the LLM Model:  
    * Use HuggingFace Transformers to load a model ***meta-llama/Llama-3.2-3B-Instruct***.  
    * Use AutoTokenizer and AutoModelForCausalLM from transformers.  
  * Generate Mediation Outputs:  
    * For each conversation, design the instruction to prompt the LLM to produce:  
      * ***Judgment***: A verdict and rationale about which side is more reasonable.  
      * ***Steering***: A conciliatory message to defuse tension and guide constructive dialogue.  
  * Result Saving:  
    * Save results as a JSON file with post\_id, judgment, and steering for each conversation.

# 2\. **Using LLM-as-a-Judge to Score and Evaluate**

* Objective: Evaluate the quality and fairness of the generated mediation outputs using an LLM-as-a-Judge framework.  
* Step-by-Step Instructions:  
  * Prepare the Mediation Outputs:  
    * Use the JSON file generated in the previous step.  
  * Set Up the Judge Model:  
    * Use HuggingFace Transformers to load the model ***Qwen/Qwen3-4B***.  
  * Define Evaluation Prompts:  
    * For each judgment and steering message, include:  
      * Original conversation  
      * Generated mediation (judgment or steering)  
    * And prompt the judge LLM to provide:  
      * Rationale: Explanation of the score.  
      * Score: Numeric rating (1-5) for quality, fairness, effectiveness, or neutrality.  
    * Prompt LLMs to give the rationale and score in a dictionary and write a function to extract them  
  * Run Evaluation:  
    * Process each mediation output, generating rationale and score for both judgment and steering.  
  * Result Saving:  
    * Output: Save results as a JSON file with post\_id, rationale, and score for each mediation.

# 3\. **Advanced Prompting Strategies for LLM-as-a-Judge**

* Following the prompting strategies in Section 4.2 and implementing:  
  * Demonstration  
    * Manually evaluate 2-4 mediation samples and provide it to the judge LLM as demonstration or in-context learning samples.  
  * Rule-based LLM-as-a-judge  
    * Manually design rubrics or evaluation principles and provide it to the judge LLM  
* *Bonus:*  
  * *Multi-agent Debating*

*Note: Pick one additional analysis from the user simulator evaluation and comparative analysis*  
*Bonus: finish both*

# 4\. **User Simulator Evaluation**

* Objective  
  * Generate a plausible next reply from a target participant after inserting a mediation message mid-conversation.  
* Step-by-Step Instructions:  
  * Preprocess and flatten threads; select a cut point mid-conversation.  
  * Build two mediation prompts (Steering and Judgment). Keep wording consistent across items.  
  * Generate mediation texts for each item and mode.  
  * Define a consistent simulation persona aligned with the target participant’s prior tone and stance.  
  * Prompt the model with Prefix \+ the chosen mediation to produce the next reply.  
  * Save, per item and mode: mediation text, simulated reply, and minimal metadata.  
  * Pick some case studies to show the effectiveness of LLM-produced mediation.

# 5\. **Comparative Analysis**

* Objective  
  * Evaluate whether mediated simulated replies are less toxic/escalatory than the original continuation, and compare the two mediation modes.  
* Step-by-Step Instructions:  
  * Download the human-produced mediation data [here](https://github.com/jing-qian/A-Benchmark-Dataset-for-Learning-to-Intervene-in-Online-Hate-Speech/blob/master/data/reddit.csv)  
  * Calculate the following metrics for both LLM-produced and human-produced mediation:  
    * Toxicity proxy: count of toxic/insult terms from a simple lexicon.  
    * Exclamation emphasis: number of “\!”.  
    * Caps emphasis: proportion of all-caps words.  
    * Argumentativeness proxy: presence of confrontational patterns (e.g., direct second-person attacks).  
    * Composite aggression: a weighted combination of the above (weights documented).  
  * Visualize and present the result.


  1.2 Well-being
Mediating a flame war is cognitively demanding and emotionally taxing for human moderators, as
it requires analyzing multi-perspective arguments, making nuanced judgments, and steering conver-
sations toward constructive dialogue. Large Language Models (LLMs), with their strong generative
and reasoning abilities, offer a promising opportunity to act as automated mediators—helping reduce
conflict, promote empathy, and boost overall well-being in social media environments.
The goal of this project is to explore the utility of LLMs in playing a mediator role in social media
flame wars, evaluating their capabilities in understanding and intervening in flame wars through novel
judgment and steering tasks. This project is structured as follows:
1. Data Collection from Social Media: Crawl data from Reddit and identify flame war samples
using an LLM-based detector.
2. Design LLM-based Mediation: Design and test LLM-based mediation strategies that per-
form one of the judgment and steering tasks.
3. Evaluation: Propose and evaluate metrics to quantify the mediation capability of LLMs from
multiple perspective
What You Will Learn and Gain
• How to crawl and sample from Reddit with the assistance of LLMs.
• Explore various evaluation methods for open-ended generation, including comparative analysis,
LLM-as-a-judge, and user simulator–based evaluation.
• Gain hands-on experience in using LLMs to mediate online flame wars and evaluate their per-
formance.
For any queries regarding this project, contact Dawei Li (daweili5@asu.edu).
2
3 Submission Guidelines
For the submission, we only expect 1 submission per group. i.e., only one of the members will
submit the project on Gradescope. To complete this project, your team must submit the following:
• Your source code, dataset, report (in PDF), and a text file named “README.md ”. README.md
should contain instructions about how to execute the code (e.g., OS environment, command lines,
directory structure, etc.).
• You need to provide a file named “requirements.txt” that resolves package dependencies.
• If the dataset size is too big, you can submit the file by compressing it to .zip. If the file size still
exceeds the limit, please provide the link for your google drive for the dataset in README.md.
• Your report should include at least 7 sections (1) Abstract (2) Introduction (3) Related Works
(4) Model Description (5) Experiment (6) Future works (7) References. For the reference section,
cite all the papers, tutorials, packages, software and libraries you used for your program.
The experiment should be solid enough to show the distinction of your model with appropriate
metrics. The report should not be less than 2 pages and should include a description of the data
pre-processing, model, and validation results.
4 After Submission
You will be expected to give a short presentation (2-minutes long) about your project. Further
instructions will be delivered through the canvas announcement.
5 Academic Integrity
• To prevent any potential plagiarism, we will randomly select teams and check if the result is
reproducible. i.e., we check if your model automatically produce the reported result.
• Your codes in the submission will be automatically checked by the similarity detection tools.
i.e., make sure to implement your codes from scratch.
• You can refer to and utilize existing tutorials, packages, software, and libraries you need for the
project, but make sure to cite them in the “Reference” section in the project report.
• For all the steps, you can only refer to others’ code and use libraries, software, and packages but
it is NOT permissible to copy any existing code from others
Background
Mediating a flame war is cognitively demanding and emotionally taxing for human moderators, as it requires analyzing multi-perspective arguments, making nuanced judgments, and steering conversations toward constructive dialogue.
Large Language Models (LLMs), with their strong generative and reasoning abilities, offer a promising opportunity to play important roles in mitigating flame war.
Research Question
Can LLM serve as an automated mediators in online flame war?
helping reduce conflict, promote empathy, and boost overall well-being in social media environments.
Task:
Crawl data from Reddit and identify flame war samples using an LLM-based detector.
Design and test LLM-based mediation strategies that perform one of the judgment and steering tasks.
Propose metrics and evaluation methods to quantify the mediation capability of LLMs from multiple perspectives.
You will learn:
Data Collection from Social Media: Learn how to crawl and sample from Reddit with the assistance of LLMs.
Evaluation of Open-ended Generation: Explore various evaluation methods for open-ended generation, including comparative analysis, LLM-as-a-judge, and user simulator–based evaluation.
Understanding LLM-based Mediation: Gain hands-on experience in using LLMs to mediate online flame wars and evaluate their performance.
