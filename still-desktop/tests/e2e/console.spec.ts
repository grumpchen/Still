import {test,expect} from '@playwright/test';

test('Console edits the selected widget and retains status across a global plugin toggle',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('still-first-run-tutorial-v1','done'));
  await page.goto('/design-preview.html');
  await page.getByRole('button',{name:'Open Console'}).click();
  const panel=page.getByRole('dialog',{name:'Console',exact:true});
  await expect(panel.getByRole('tab',{name:'Widgets'})).toHaveAttribute('aria-selected','true');
  await panel.getByRole('tab',{name:'Workspaces'}).click();
  await panel.locator('.still-console-workspace-row').filter({hasText:'Design'}).getByRole('button',{name:'Switch'}).click();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await panel.getByRole('option',{name:/Notes/}).first().click();
  await panel.getByRole('combobox',{name:'Color Tag',exact:true}).selectOption('blue');
  await expect(panel.getByRole('combobox',{name:'Task status',exact:true})).toHaveCount(0);
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('checkbox',{name:'Task Status enabled'}).check();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await panel.getByRole('combobox',{name:'Task status',exact:true}).selectOption('in-progress');
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('checkbox',{name:'Task Status enabled'}).uncheck();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await expect(panel.getByRole('combobox',{name:'Task status',exact:true})).toHaveCount(0);
  await panel.getByRole('tab',{name:'Plugins'}).click();
  await panel.getByRole('checkbox',{name:'Task Status enabled'}).check();
  await panel.getByRole('tab',{name:'Widgets'}).click();
  await expect(panel.getByRole('combobox',{name:'Task status',exact:true})).toHaveValue('in-progress');
  await panel.getByRole('button',{name:'Locate',exact:true}).click();
  await expect(panel).toHaveCount(0);
});
