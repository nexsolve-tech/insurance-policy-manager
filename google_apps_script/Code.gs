/**
 * Google Apps Script Web App for Insurance Policy Database (v2.0)
 * Features: Complete CRUD (Insert, Read, Update by Policy_ID, Delete)
 */

function setupSheetTabs() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // 1. Policies_Master Tab
  var masterSheet = ss.getSheetByName('Policies_Master');
  if (!masterSheet) {
    masterSheet = ss.insertSheet('Policies_Master');
  }
  
  var headers = [
    'Policy_ID',
    'Date',
    'Customer_Name',
    'Mobile_Number',
    'Policy_Number',
    'Vehicle_Number',
    'Vehicle',
    'Chassis_Number',
    'Engine_Number',
    'HP_Bank',
    'Insurance_Type',
    'Insurance_Company',
    'Policy_Start_Date',
    'Policy_End_Date',
    'OD_Net_Premium',
    'Premium',
    'Renewal_Status',
    'PDF_Filename',
    'Created_At',
    'Updated_At'
  ];
  
  masterSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  masterSheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#1E293B').setFontColor('#FFFFFF');
  masterSheet.setFrozenRows(1);
  
  // 2. Renewal_Followups Tab
  var followSheet = ss.getSheetByName('Renewal_Followups');
  if (!followSheet) {
    followSheet = ss.insertSheet('Renewal_Followups');
  }
  
  var followHeaders = [
    'Followup_ID',
    'Policy_Number',
    'Customer_Name',
    'Vehicle_Number',
    'Policy_End_Date',
    'Assigned_Agent',
    'Contact_Status',
    'Notes',
    'Quoted_Premium',
    'Last_Updated'
  ];
  
  followSheet.getRange(1, 1, 1, followHeaders.length).setValues([followHeaders]);
  followSheet.getRange(1, 1, 1, followHeaders.length).setFontWeight('bold').setBackground('#1E293B').setFontColor('#FFFFFF');
  followSheet.setFrozenRows(1);
}

function calculateRenewalStatus(policyEndDateStr) {
  if (!policyEndDateStr) return 'Active';
  var endDate = new Date(policyEndDateStr);
  if (isNaN(endDate.getTime())) return 'Active';
  var today = new Date();
  var diffDays = Math.ceil((endDate - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Expired';
  if (diffDays <= 7) return 'Expiring_7D';
  if (diffDays <= 15) return 'Expiring_15D';
  if (diffDays <= 30) return 'Expiring_30D';
  if (diffDays <= 60) return 'Expiring_60D';
  return 'Active';
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.tryLock(10000);
  
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Policies_Master');
    if (!sheet) {
      setupSheetTabs();
      sheet = ss.getSheetByName('Policies_Master');
    }
    
    var data = JSON.parse(e.postData.contents);
    var now = new Date().toISOString();
    
    // ACTION: UPDATE by Policy_ID
    if (data.action === 'update' && data.policy && data.policy.Policy_ID) {
      var targetId = String(data.policy.Policy_ID).trim();
      var values = sheet.getDataRange().getValues();
      var rowIndex = -1;
      
      for (var r = 1; r < values.length; r++) {
        if (String(values[r][0]).trim() === targetId) {
          rowIndex = r + 1; // 1-indexed for Sheet API
          break;
        }
      }
      
      if (rowIndex === -1) {
        return ContentService.createTextOutput(JSON.stringify({
          success: false,
          error: 'Policy_ID not found: ' + targetId
        })).setMimeType(ContentService.MimeType.JSON);
      }
      
      var p = data.policy;
      var status = calculateRenewalStatus(p.Policy_End_Date || p.policy_end_date);
      
      var updateRow = [
        targetId,
        p.Date || p.issue_date || '',
        p.Customer_Name || p.customer_name || '',
        p.Mobile_Number || p.mobile_number || '',
        p.Policy_Number || p.policy_number || '',
        p.Vehicle_Number || p.vehicle_number || '',
        p.Vehicle || p.vehicle || '',
        p.Chassis_Number || p.chassis_number || '',
        p.Engine_Number || p.engine_number || '',
        p.HP_Bank || p.hp_bank || 'None',
        p.Insurance_Type || p.insurance_type || '',
        p.Insurance_Company || p.insurance_company || '',
        p.Policy_Start_Date || p.policy_start_date || '',
        p.Policy_End_Date || p.policy_end_date || '',
        p.OD_Net_Premium || p.od_net_premium || 0,
        p.Premium || p.premium || 0,
        p.Renewal_Status || status,
        p.PDF_Filename || p.file || '',
        p.Created_At || values[rowIndex - 1][18] || now,
        now // Updated_At
      ];
      
      sheet.getRange(rowIndex, 1, 1, updateRow.length).setValues([updateRow]);
      
      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        action: 'updated',
        policyId: targetId
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // ACTION: DELETE by Policy_ID
    if (data.action === 'delete' && data.policyId) {
      var delId = String(data.policyId).trim();
      var vals = sheet.getDataRange().getValues();
      for (var d = 1; d < vals.length; d++) {
        if (String(vals[d][0]).trim() === delId) {
          sheet.deleteRow(d + 1);
          return ContentService.createTextOutput(JSON.stringify({
            success: true,
            action: 'deleted',
            policyId: delId
          })).setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({
        success: false,
        error: 'Policy_ID not found for deletion'
      })).setMimeType(ContentService.MimeType.JSON);
    }
    
    // ACTION: INSERT (Single or Batch)
    var policies = Array.isArray(data) ? data : (data.policies ? data.policies : [data]);
    var rows = [];
    
    for (var i = 0; i < policies.length; i++) {
      var item = policies[i];
      var pid = item.Policy_ID || item.policy_id || ('POL-' + Utilities.getUuid().substring(0, 8).toUpperCase());
      var rStatus = item.Renewal_Status || calculateRenewalStatus(item.Policy_End_Date || item.policy_end_date);
      
      rows.push([
        pid,
        item.Date || item.issue_date || '',
        item.Customer_Name || item.customer_name || '',
        item.Mobile_Number || item.mobile_number || '',
        item.Policy_Number || item.policy_number || '',
        item.Vehicle_Number || item.vehicle_number || '',
        item.Vehicle || item.vehicle || '',
        item.Chassis_Number || item.chassis_number || '',
        item.Engine_Number || item.engine_number || '',
        item.HP_Bank || item.hp_bank || 'None',
        item.Insurance_Type || item.insurance_type || '',
        item.Insurance_Company || item.insurance_company || '',
        item.Policy_Start_Date || item.policy_start_date || '',
        item.Policy_End_Date || item.policy_end_date || '',
        item.OD_Net_Premium || item.od_net_premium || 0,
        item.Premium || item.premium || 0,
        rStatus,
        item.PDF_Filename || item.file || '',
        now, // Created_At
        now  // Updated_At
      ]);
    }
    
    if (rows.length > 0) {
      var lastRow = sheet.getLastRow();
      sheet.getRange(lastRow + 1, 1, rows.length, rows[0].length).setValues(rows);
    }
    
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      action: 'inserted',
      count: rows.length
    })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: err.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Policies_Master');
    if (!sheet) {
      return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
    }
    
    var data = sheet.getDataRange().getValues();
    if (data.length <= 1) {
      return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
    }
    
    var headers = data[0];
    var results = [];
    
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var obj = {};
      for (var j = 0; j < headers.length; j++) {
        var key = String(headers[j]).trim();
        var val = row[j];
        if (val instanceof Date) {
          var y = val.getFullYear();
          var m = String(val.getMonth() + 1).padStart(2, '0');
          var d = String(val.getDate()).padStart(2, '0');
          val = y + '-' + m + '-' + d;
        }
        obj[key] = val;
      }
      results.push(obj);
    }
    
    return ContentService.createTextOutput(JSON.stringify(results)).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}
