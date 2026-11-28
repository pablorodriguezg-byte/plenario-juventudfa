import glob

files = glob.glob("src/**/*.tsx", recursive=True) + glob.glob("src/**/*.ts", recursive=True)
for filepath in files:
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()
    
    modified = False
    new_content = content
    new_content = new_content.replace("text-[#4A154B] dark:text-purple-300>Fav", "text-emerald-700 dark:text-emerald-400>Fav")
    new_content = new_content.replace("text-purple-900 dark:text-purple-300 font-bold>A Favor", "text-emerald-700 dark:text-emerald-300 font-bold>A Favor")
    new_content = new_content.replace("text-purple-950 dark:text-purple-200>A Favor", "text-emerald-950 dark:text-emerald-200>A Favor")
    new_content = new_content.replace("text-[#4A154B] dark:text-purple-300\">Fav", "text-emerald-700 dark:text-emerald-400\">Fav")
    new_content = new_content.replace("text-purple-900 dark:text-purple-300 font-bold\">A Favor", "text-emerald-700 dark:text-emerald-300 font-bold\">A Favor")
    new_content = new_content.replace("text-purple-950 dark:text-purple-200\">A Favor", "text-emerald-950 dark:text-emerald-200\">A Favor")
    
    if new_content != content:
        content = new_content
        modified = True
        print(f"Updated {filepath}")
            
    if modified:
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)
print("Done")
